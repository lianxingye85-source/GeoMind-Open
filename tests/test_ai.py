"""Test the real Flask policy route and provider failure paths, without external requests."""
import json
import os
import secrets
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

import requests
from support import ROOT, COURSES
sys.path.insert(0,str(ROOT))
from backend.classroom import create_classroom
from backend.policy import load_registry


class AiPolicy(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        key=secrets.token_hex(20)
        self.env=patch.dict(os.environ,{"AI_PROVIDER":"mock","AI_REQUESTS_PER_MINUTE":"2",
            "AI_DAILY_LIMIT":"4","REGISTRATION_OPEN":"true","STUDENT_JOIN_CODE":key,"TEACHER_PASSWORD":key,
            "AI_TIMEOUT_SECONDS":"1","AI_MODEL":"synthetic-model","AI_ENDPOINT":"https://example.invalid/chat",
            "AI_API_KEY":secrets.token_hex(16)})
        self.env.start()
        self.addCleanup(self.env.stop)
        self.app=create_classroom(Path(self.tmp.name),secrets.token_hex(32),load_registry())
        self.student=self.app.test_client()
        self.teacher=self.app.test_client()
        name="qa_provider"
        self.assertIn(self.student.post("/api/auth/register",json={"username":name,"password":key,"join_code":key}).status_code,(201,200))
        self.assertEqual(self.student.post("/api/auth/student-login",json={"username":name,"password":key}).status_code,200)
        self.assertEqual(self.teacher.post("/api/auth/teacher-login",json={"password":key}).status_code,200)
        self.body={"course":1,"stage":1,"messages":[{"role":"user","content":"演示问题，先比较哪两张图？"}]}

    def ask(self):
        return self.student.post("/api/ai",json=self.body)

    def test_policy_quota_stream_and_non_ai_persistence(self):
        rule={"course":1,"stages":[False,True,True,True]}
        self.assertEqual(self.student.post("/api/classroom/ai",json=rule).status_code,403)
        self.assertEqual(self.teacher.post("/api/classroom/ai",json=rule).status_code,200)
        self.assertEqual(self.ask().status_code,403)
        self.teacher.post("/api/classroom/ai",json={**rule,"stages":[True]*4})
        self.body["stage"]=2
        self.assertEqual(self.ask().status_code,403)
        self.body["stage"]=1
        content=self.ask().get_json()["choices"][0]["message"]["content"]
        self.assertIn("模拟",content)
        self.assertIn(load_registry()[0]["stages"][0],content)
        self.body["stream"]=True
        streamed=self.ask()
        self.assertEqual(streamed.status_code,200)
        self.assertEqual(json.loads(streamed.get_data().splitlines()[-1])["type"],"done")
        self.assertEqual(self.ask().status_code,429)
        self.assertEqual(self.student.put("/api/state",json={"data":{"fields":{"demo":"可继续提交"}}}).status_code,200)
        self.assertEqual(self.student.get("/api/state").get_json()["data"]["fields"]["demo"],"可继续提交")

    def test_busy_slot_and_sse_translation(self):
        one = threading.BoundedSemaphore(1)
        one.acquire()
        with patch("backend.ai.SLOTS",one):
            self.assertEqual(self.ask().status_code,429)
            one.release()
            self.body["stream"]=True
            fake=MagicMock()
            fake.status_code=200
            packet=b'data: {"choices":[{"delta":{"content":"map"}}]}\n\ndata: [DONE]\n\n'
            fake.iter_content.return_value=[packet[:16],packet[16:]]
            with patch.dict(os.environ,AI_PROVIDER="openai-compatible"),patch("backend.ai.requests.post",return_value=fake):
                result=self.ask()
                self.assertEqual(result.status_code,200)
                chunks=[json.loads(x) for x in result.get_data().splitlines()]
                self.assertEqual(chunks,[{"type":"delta","text":"map"},{"type":"done"}])
                result.close()
            self.assertTrue(one.acquire(blocking=False))
            one.release()

    def test_interrupted_stream_returns_error_and_releases_slot(self):
        slot = threading.BoundedSemaphore(1)
        fake = MagicMock()
        fake.status_code = 200
        fake.iter_content.return_value = [b'data: {"choices":[{"delta":{"content":"map"}}]}\n\n']
        self.body["stream"] = True
        with patch("backend.ai.SLOTS", slot), patch.dict(os.environ, AI_PROVIDER="openai-compatible"), \
                patch("backend.ai.requests.post", return_value=fake):
            result = self.ask()
            chunks = [json.loads(line) for line in result.get_data().splitlines()]
            self.assertEqual([chunk["type"] for chunk in chunks], ["delta", "error"])
            result.close()
            self.assertTrue(slot.acquire(blocking=False))
            slot.release()
        fake.close.assert_called_once()

    def test_06_independent_judgment(self):
        self.body["course"]=6
        self.assertEqual(self.ask().status_code,403)
        record=self.student.get("/api/lesson6r73/state").get_json()
        self.student.post("/api/lesson6r73/judgment",json={"operation":secrets.token_hex(12),
            "revision":record["revision"],"stage":"initial","choice":"both","confidence":3,"reason":"虚构初判"})
        self.assertEqual(self.ask().status_code,200)

    def test_provider_timeout_stops_after_one_retry(self):
        with patch.dict(os.environ,AI_PROVIDER="openai-compatible"), patch("backend.ai.requests.post",
                side_effect=requests.ConnectTimeout()) as upstream:
            response=self.ask()
        self.assertEqual(response.status_code,504)
        self.assertEqual(upstream.call_count,2)
        self.assertEqual(self.student.get("/api/state").status_code,200)

    def test_provider_http_failure_and_invalid_config(self):
        fake=MagicMock()
        fake.status_code=503
        with patch.dict(os.environ,AI_PROVIDER="openai-compatible"), patch("backend.ai.requests.post",
                return_value=fake) as upstream:
            self.assertEqual(self.ask().status_code,502)
            self.assertEqual(upstream.call_count,1)
        with patch.dict(os.environ,AI_PROVIDER="not-configured"):
            self.assertEqual(self.ask().status_code,503)

    def test_compatible_contract_with_synthetic_response(self):
        fake=MagicMock()
        fake.status_code=200
        fake.iter_content.return_value=[json.dumps({"choices":[{"message":{"content":"模拟上游响应"}}]}).encode()]
        with patch.dict(os.environ,AI_PROVIDER="openai-compatible"),patch("backend.ai.requests.post",return_value=fake) as upstream:
            response=self.ask()
        self.assertEqual(response.get_json()["choices"][0]["message"]["content"],"模拟上游响应")
        args=upstream.call_args.kwargs
        self.assertEqual(args["json"]["model"],"synthetic-model")
        self.assertEqual(args["json"]["messages"][0]["role"],"system")
        self.assertFalse(args["allow_redirects"])


if __name__=="__main__":
    unittest.main(verbosity=2)
