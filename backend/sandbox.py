"""Generate completely fictional, per-visitor classroom records."""
import json
import secrets


def seed_demonstration(db, courses):
    with db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        if conn.execute("SELECT 1 FROM settings WHERE key='demo_seed_version'").fetchone():
            return
        for index, username in enumerate(("demo_explorer", "demo_river", "demo_delta")):
            # Demo students are selected only by the scoped experience endpoint.
            state = dict(name=username, fields={}, completed=[], logs=[], aiHistory=[], xp=0, chatCount=0)
            if index:
                state["fields"] = {"tsbFinalReport": "演示数据：东南侧点位较密，比较两侧地形后再判断。"}
                state["completed"] = [1, 2, 3, 4][:index + 1]
                state["investigationCasesV43"] = {"004": {"notes": "演示数据：按地形和水热差异初划。"}}
                state["agricultureLesson2"] = {
                    "fields": {}, "completed": ["stage1"],
                    "drawings": {"chinaInitial": [{"type": "line", "color": "#b22b36",
                        "points": [{"x": 0.35, "y": 0.43}, {"x": 0.45, "y": 0.56}]}]}}
            epoch = secrets.token_hex(16)
            conn.execute("INSERT INTO users(username,password_hash,auth_version,account_epoch33) VALUES(?,?,?,?)",
                         (username, "!", secrets.randbits(52) + 1, epoch))
            conn.execute("INSERT INTO student_states(username,state_json) VALUES(?,?)",
                         (username, json.dumps(state, ensure_ascii=False)))
            if index:
                sid = conn.execute("SELECT round FROM course_rounds73 WHERE course='CASE001'").fetchone()[0]
                conn.execute("INSERT INTO course_members73 VALUES('CASE001',?,?,?,'01',?,?)",
                             (sid,username,epoch,index,secrets.token_urlsafe(24)))
                message = ("演示数据：四个候选地点怎么比较？先看交通图。" if index == 1 else
                           "演示数据：再对照人口图，看同一个地点的证据是否一致。")
                conn.execute("INSERT INTO course_messages73(course,round,group_code,username,epoch,kind,content) VALUES('CASE001',?,'01',?,?,'message',?)",
                             (sid,username,epoch,json.dumps(message,ensure_ascii=False)))
        conn.execute("UPDATE settings SET value_json=? WHERE key='gates'",
                     (json.dumps({key: [True]*4 for key in courses}, ensure_ascii=False),))
        conn.execute("INSERT INTO settings VALUES('demo_seed_version','1')")
