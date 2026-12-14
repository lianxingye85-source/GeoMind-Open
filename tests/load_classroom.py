"""30 independent authenticated students, simultaneous durable submissions and teacher reads."""
import argparse
import concurrent.futures
import hashlib
import json
import math
import os
from pathlib import Path
import secrets
import statistics
import threading
import time

from support import Client, Server, drawing_png, new_id


def metrics(values):
    values=sorted(values)
    return {"requests":len(values),"p50_ms":round(statistics.median(values),2),
            "p95_ms":round(values[math.ceil(.95*len(values))-1],2),"max_ms":round(values[-1],2)}


def sample_processes(master,stop,peaks):
    """Sample Linux RSS (sum including shared pages) and CPU seconds (user + system)."""
    hz=os.sysconf("SC_CLK_TCK")
    while not stop.wait(.05):
        if not Path("/proc").is_dir():
            return
        pids=[str(master)]
        for proc in Path("/proc").glob("[0-9]*"):
            try:
                fields=(proc/"stat").read_text().rsplit(") ",1)[1].split()
                if int(fields[1])==master:
                    pids.append(proc.name)
            except (OSError, IndexError, ValueError):
                continue
        rss=0
        cpu=0
        for pid in pids:
            try:
                status=Path(f"/proc/{pid}/status").read_text().splitlines()
                rss+=int(next(s for s in status if s.startswith("VmRSS:")).split()[1])
                stat=Path(f"/proc/{pid}/stat").read_text().rsplit(") ",1)[1].split()
                cpu+=(int(stat[11])+int(stat[12]))/hz
            except (FileNotFoundError,StopIteration):
                continue
        peaks["rss_mib"]=max(peaks["rss_mib"],round(rss/1024,1))
        if peaks["cpu_start"] is None:peaks["cpu_start"]=cpu
        peaks["cpu_end"]=cpu


def run(users=30):
    latencies={}
    lock=threading.Lock()
    errors=[]
    stop=threading.Event()
    teacher_stop=threading.Event()
    peaks={"rss_mib":0,"cpu_start":None,"cpu_end":None}
    # Separate cookie jars, password hashes, vectors and uploaded PNGs for every participant.
    identities=[(f"test_geo_{i:02d}",secrets.token_urlsafe(18)) for i in range(users)]
    pngs=[drawing_png() for _ in identities]
    with Server() as srv:
        teacher=srv.teacher()
        srv.open_courses(teacher)
        with concurrent.futures.ThreadPoolExecutor(max_workers=min(4,users)) as pool:
            def bootstrap(pair):
                name,pw=pair
                Client(srv.base).post("/api/auth/register",{"username":name,
                    "password":pw,"join_code":srv.join_code},expect=(200,201))
            list(pool.map(bootstrap,identities))

        def timed(stage,call):
            start=time.perf_counter()
            try:return call()
            finally:
                latency=(time.perf_counter()-start)*1000
                with lock:latencies.setdefault(stage,[]).append(latency)
        monitor=threading.Thread(target=sample_processes,args=(srv.process.pid,stop,peaks))
        monitor.start()
        def poll():
            try:
                while not teacher_stop.is_set():
                    timed("teacher_summary",lambda:teacher.call("/api/lesson4/teacher/summary?light=1"))
                    teacher_stop.wait(.08)
            except Exception as e:
                with lock:errors.append(str(e))

        gate=threading.Barrier(users,timeout=60)
        def worker(index):
            name,pw=identities[index]
            c=Client(srv.base)
            try:
                gate.wait()
                timed("login",lambda:c.post("/api/auth/student-login",{"username":name,"password":pw}))
                page=timed("course_page",lambda:c.call("/",binary=True))
                assert b"<html" in page.lower()
                catalog=timed("catalog",lambda:c.call("/api/courses"))
                assert len(catalog["courses"])==8
                record=timed("stage_load",lambda:c.call("/api/lesson4/state"))
                payload=record["payload"]
                payload["agricultureLesson2"].update({
                    "fields":{"note":f"虚构演示 {name}"},
                    "completed":["stage1"],
                    "drawings":{"chinaInitial":[{"type":"line","points":[[.1,.2],[.3,.4]]}]}})
                change={"epoch":record["epoch"],"base_revision":record["revision"],
                        "operation_id":new_id(),"payload":payload}
                gate.wait()
                ack=timed("stage_save",lambda:c.call("/api/lesson4/state","PUT",change))
                again=timed("save_retry",lambda:c.call("/api/lesson4/state","PUT",change))
                assert ack["revision"]==again["revision"] and again["duplicate"]
                headers={"Content-Type":"image/png","X-Drawing-Hash":ack["drawing_hashes"]["initial"],
                         "X-Account-Epoch":record["epoch"]}
                gate.wait()
                timed("png_upload",lambda:c.call("/api/lesson4/images/initial","PUT",pngs[index],headers=headers))
                restored=timed("stage_verify",lambda:c.call("/api/lesson4/state"))
                assert restored["revision"]==ack["revision"] and restored["payload"]==payload
            except Exception as e:
                gate.abort()
                with lock:errors.append(f"student {index}: {type(e).__name__} {e}")

        polling=threading.Thread(target=poll)
        polling.start()
        start=time.perf_counter()
        try:
            with concurrent.futures.ThreadPoolExecutor(max_workers=users) as pool:
                list(pool.map(worker,range(users)))
        finally:
            teacher_stop.set()
            polling.join()
            stop.set()
            monitor.join()
        elapsed=time.perf_counter()-start
        summary=teacher.call("/api/lesson4/teacher/summary?light=1")["students"]
        completed=0
        matched_png=0
        for i,(name,_) in enumerate(identities):
            row=next((x for x in summary if x["username"]==name),{})
            if row.get("revision")==1 and row.get("completed")==["stage1"]:completed+=1
            try:
                data=teacher.call(f"/api/lesson4/teacher/image/{name}/initial",binary=True)
                if hashlib.sha256(data).digest()==hashlib.sha256(pngs[i]).digest():matched_png+=1
            except AssertionError as e:errors.append(str(e))
        return {"users":users,"server":"gunicorn 1 worker, 8 gthread","wall_seconds":round(elapsed,3),
                "success":not errors and completed==users and matched_png==users,
                "teacher_confirmed_unique_submissions":completed,"teacher_verified_png":matched_png,
                "png_bytes_each":len(pngs[0]),"png_bytes_total":sum(map(len,pngs)),
                "rss_peak_mib":peaks["rss_mib"],
                "cpu_seconds":round(peaks["cpu_end"]-peaks["cpu_start"],2) if peaks["cpu_start"] is not None else None,
                "latencies":{k:metrics(v) for k,v in sorted(latencies.items())},"errors":errors}


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--users",type=int,default=30,choices=range(1,61),metavar="1..60")
    args=p.parse_args()
    report=run(args.users)
    print(json.dumps(report,ensure_ascii=False,indent=2))
    raise SystemExit(0 if report["success"] else 1)
