"""HTTP integration tests on a new SQLite database, with invented work only."""
import io
import json
import secrets
import time
import unittest
import zipfile

from support import Client, COURSES, Server, drawing_png, l4_update, new_id


class ClassroomFlows(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = Server()
        cls.server.__enter__()
        cls.addClassCleanup(cls.server.__exit__, None, None, None)
        cls.teacher = cls.server.teacher()
        cls.server.open_courses(cls.teacher)

    def new_student(self, name):
        return self.server.student("qa_" + name)

    def test_permissions_and_sandbox(self):
        anon = Client(self.server.base)
        student = self.new_student("privacy")
        for path in ("/api/lesson4/teacher/summary", "/api/lesson5/teacher/summary",
                     "/api/lesson6r73/teacher", "/api/lesson8/teacher", "/api/course-export77/6"):
            for client in (anon, student):
                client.call(path, expect=(401, 403))
        student.post("/api/classroom/gates", {"gates": {}}, expect=(401, 403))
        anon.call("/api/state", expect=(401, 403))
        anon.post("/api/auth/register", {"username": "qa_denied", "password": new_id()}, expect=403)
        a, b = Client(self.server.base), Client(self.server.base)
        for client in (a, b):
            client.post("/api/demo/start", {"role": "teacher"})
        a.post("/api/classroom/gates", {"gates": {COURSES[0]: [True, False, False, False]}})
        self.assertEqual(b.call("/api/classroom/status")["gates"][COURSES[0]], [True]*4)
        self.assertEqual(self.teacher.call("/api/classroom/status")["gates"][COURSES[0]], [True]*4)
        a.post("/api/demo/start", {"role": "student"})
        self.assertFalse(a.call("/api/classroom/status")["gates"][COURSES[0]][1])
        a.call("/api/lesson4/teacher/summary", expect=(401, 403))
        b.call("/api/lesson4/teacher/student/qa_privacy", expect=(404,403))
        student.post("/api/auth/logout", {})
        student.call("/api/state", expect=(401, 403))

    def test_demo_admission_rejects_invalid_entry_before_consuming_room(self):
        with Server(DEMO_ROOMS_PER_HOUR="1") as server:
            visitor = Client(server.base)
            visitor.post("/api/demo/start", {"role":"unrecognized"}, expect=400)
            visitor.post("/api/demo/start", {"role":"student", "padding":"地"*1024}, expect=400)
            visitor.post("/api/demo/start", {"role":"student"},
                         headers={"Origin":"https://example.invalid"}, expect=403)
            visitor.post("/api/demo/start", {"role":"student"})
            visitor.post("/api/demo/start", {"role":"teacher"})
            visitor.call("/api/lesson4/teacher/summary?light=1")
            Client(server.base).post("/api/demo/start", {"role":"student"}, expect=503)

    def test_course_boundaries(self):
        status = self.teacher.call("/api/classroom/status")
        self.assertEqual(set(status["courses"]), set(COURSES))
        self.assertEqual(set(status["gates"]), set(COURSES))
        for path in ("/api/lesson9/state", "/api/course-groups73/CASE009/status",
                     "/api/course-export77/9", "/courses/CASE009", "/api/courses/CASE_DEMO"):
            self.teacher.call(path, expect=(400,404))
        self.teacher.post("/api/classroom/courses", {"courses": {"专题五·第一课时": True}}, expect=(400,404,422))

    def test_02_pk_match_ready_score_and_ai_lock(self):
        a, b = self.new_student("pk_a"), self.new_student("pk_b")
        sid = a.call("/api/lesson2-fix36/pace")["session"]
        def play(client, **fields):
            return client.post("/api/lesson2-fix36/pk", {"session": sid, **fields})
        room = play(a, action="match", pack="mixed")
        second = play(b, action="match", pack="mixed")
        self.assertEqual(room["code"], second["code"])
        code = room["code"]
        self.assertEqual(play(a, action="ready", code=code)["status"], "ready")
        both = play(b, action="ready", code=code)
        self.assertEqual(both["status"], "running")
        a.post("/api/ai", {"course": 2, "stage": 2, "messages": [
            {"role": "user", "content":"演示分区依据"}]}, expect=(403,409))
        time.sleep(max(0, both["start"] - time.time()) + .1)
        for i in range(8):
            for client in (a, b):
                play(client, action="answer", code=code, index=i, choice=0)
            if i == 0:
                replay = play(a, action="answer", code=code,index=0,choice=0)
                self.assertEqual(replay["question"]["index"],1)
        final = play(b, action="poll", code=code)
        self.assertEqual(final["status"], "done")
        self.assertEqual(len(final["review"]), 8)
        report = self.teacher.call("/api/lesson2-fix38/pk-report")
        self.assertIn("qa_pk_a", str(report))
        self.assertIn("seconds",str(report))

    def test_04_vectors_retry_conflict_showcase_image_and_relogin(self):
        pwd = secrets.token_urlsafe(20)
        name = "qa_cartography"
        student = self.server.student(name, pwd)
        peer = self.new_student("peer")
        record, body, ack = l4_update(student, name)
        rev = ack["revision"]
        replay = student.call("/api/lesson4/state", "PUT", body)
        self.assertEqual(replay["revision"], rev)
        student.call("/api/lesson4/state", "PUT", {**body,"operation_id":new_id()}, expect=409)
        marks = {k: [{"type":"line","points":[[.18,.27],[.65,.4]]}] for k in "ABCD"}
        payload = body["payload"]
        for i,stage in enumerate(("stage1","stage2","stage3","stage5"),1):
            lesson=payload["agricultureLesson2"]
            lesson["completed"]=["stage1","stage2","stage3","stage5"][:i]
            if i==2:
                lesson["fields"]["stage2Marks"]=marks
            if i==3:
                room=student.post("/api/lesson4/room",{"action":"join"})
                student.post("/api/lesson4/room",{"action":"text","room":room["room"],
                             "text":"演示讨论，两次划线有何差异。","operation_id":new_id()})
            if i==4:
                lesson["fields"]["lineVersions54"]={"original":{"marks":marks},"revised":{"marks":marks}}
            ack=student.call("/api/lesson4/state","PUT",{**body,"base_revision":rev,
                            "operation_id":new_id(),"payload":payload})
            rev=ack["revision"]
        image=drawing_png(320,270)
        student.call("/api/lesson4/images/initial","PUT",image,headers={
            "Content-Type":"image/png","X-Drawing-Hash":ack["drawing_hashes"]["initial"],
            "X-Account-Epoch":record["epoch"]})
        self.assertEqual(self.teacher.call(f"/api/lesson4/teacher/image/{name}/initial",binary=True),image)
        peer.call(f"/api/lesson4/teacher/image/{name}/initial",expect=(401,403))
        current=self.teacher.call("/api/lesson4/teacher/showcase")
        self.teacher.call("/api/lesson4/teacher/showcase","PUT",{
            "version":current["version"], "session":current["session"],
            "selections":[{"username":name,"kind":"initial"},{"username":name,"kind":"lines"}]})
        self.assertEqual(len(peer.call("/api/lesson4/showcase")["items"]),2)
        student.post("/api/auth/logout",{})
        student.post("/api/auth/student-login",{"username":name,"password":pwd})
        restored=student.call("/api/lesson4/state")
        self.assertEqual(restored["payload"],payload)
        summary=self.teacher.call("/api/lesson4/teacher/summary?light=1")["students"]
        self.assertEqual(len(next(x for x in summary if x["username"]==name)["completed"]),4)

    def test_05_huaihe_three_options_terrain_and_group(self):
        c=self.new_student("basin")
        state=c.call("/api/lesson5/state")
        base=c.call("/api/lesson5/health63")["basemap"]
        draw={"base":base,"strokes":[{"kind":"solid","color":"#106847","points":[[.1,.3],[.25,.35]]}]}
        terrain={"model":"huaihe-map62-v1","text":"虚构沙盘","edits":[{"tool":"dig","depth":1,
                 "radius":.01,"points":[[.1,.3],[.25,.35]]}],"route":[[.1,.3],[.25,.35]],
                 "view":{"yaw":0,"pitch":.6,"zoom":16,"pan":[0,0],"style":"map","exag":2}}
        for slot in ("initial","observation","old","new","river","terrain","revision","finalmap","reflection"):
            value={"text":"演示依据，核对地势、原有河道和出口。","drawing":draw,"choice":"new"}
            if slot=="initial":
                value={"choice":"new","text":"虚构判断","readPages":[1,2],"phase":"observe"}
            if slot=="terrain":
                value=terrain
            ack=c.call("/api/lesson5/record/"+slot,"PUT",{"value":value,"operation":new_id(),
                    "revision":0,"epoch":state["epoch"],"submitted":True})
            self.assertEqual(ack["revision"],1)
        self.assertEqual(c.call("/api/lesson5/state")["completed"],[True]*4)
        teacher_record=self.teacher.call("/api/lesson5/teacher/student/qa_basin")
        self.assertIn("huaihe-map62-v1",str(teacher_record))
        peers=[c,self.new_student("basin_b")]
        room=peers[0].post("/api/lesson5/play",{"action":"join"})["room"]
        peers[1].post("/api/lesson5/play",{"action":"join","room":room})
        edit={"action":"edit","room":room,"operation":new_id(),"cells":[[45,-300],[46,-200]]}
        c.post("/api/lesson5/play",edit)
        self.assertTrue(c.post("/api/lesson5/play",edit)["replay"])
        delta=peers[1].call("/api/lesson5/play?room="+room+"&after=0")
        self.assertEqual(delta["operations"][0]["cells"],edit["cells"])

    def test_06_two_judgments_signoff_and_teacher_export(self):
        c=self.new_student("enquiry")
        base="/api/lesson6r73"
        r=c.call(base+"/state")
        def save(endpoint,**values):
            nonlocal r
            req={"operation":new_id(),"revision":r["revision"],**values}
            r=c.post(base+"/"+endpoint,req)
            return req
        save("judgment",stage="initial",choice="natural",confidence=2,reason="虚构初步判断")
        save("submit",stage="inquiry")
        payload=r["payload"]
        payload["lines"]=[{"id":"demo-line","type":"river","points":[{"x":.1,"y":.2},{"x":.3,"y":.4}]}]
        payload["answers"].update(evidence="演示证据",route="示范线",future="虚构总结")
        save("state",payload=payload)
        save("submit",stage="evidence")
        group=c.call(base+"/group")
        c.post(base+"/group/join",{"round":group["round"],"operation":new_id()})
        c.post(base+"/group/message",{"round":group["round"],"operation":new_id(),"text":"虚构讨论"})
        save("judgment",stage="final",choice="both",confidence=4,reason="虚构复核判断")
        save("submit",stage="discussion")
        last=save("submit",stage="future")
        self.assertTrue(c.post(base+"/submit",last)["duplicate"])
        self.assertTrue(r["payload"]["signedAt"])
        self.assertEqual(len(r["payload"]["completed"]),4)
        self.assertEqual(r["judgments"]["initial"]["choice"],"natural")
        manifest=self.teacher.call("/api/course-export77/6")
        self.assertGreaterEqual(len(manifest["drawings"]),1)
        raw=self.teacher.call("/api/course-export77/6?format=zip",binary=True)
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            self.assertIsNone(archive.testzip())
            self.assertIn("qa_enquiry",archive.read("all-data.json").decode())

    def test_08_diagnosis_quiz_comparison_and_group(self):
        c=self.new_student("comparison")
        material=c.call("/assets/lesson8-r70/content.json")
        r=c.call("/api/lesson8/state")
        value=r["value"]
        value["lesson"].update(quiz={},completed=[])
        for stage,plan in zip(("framework","diagnosis","comparison","final"),material["quizPlan"],strict=True):
            value["lesson"]["completed"].append(stage)
            def env():
                return {"baseRevision":r["revision"],"operation":new_id(),"value":value}
            c.post("/api/lesson8/state",env(),expect=422)
            value["lesson"]["quiz"][plan["phase"]]={qid:0 for qid in plan["ids"]}
            r=c.post("/api/lesson8/state",env())
            if stage=="diagnosis":
                room=c.post("/api/lesson8/room",{"action":"join","strait":"taiwan"})
                c.post("/api/lesson8/room",{"action":"send","room":room["room"],"operation":new_id(),
                       "text":"比较两处海峡的自然条件。"})
        self.assertEqual(len(r["value"]["lesson"]["completed"]),4)
        self.assertIn("qa_comparison",str(self.teacher.call("/api/lesson8/teacher")))
        export=self.teacher.call("/api/course-export76/8")
        self.assertIn("qa_comparison",str(export))


if __name__ == "__main__":
    unittest.main(verbosity=2)
