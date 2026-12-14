"""Classroom AI adapter. Mock is deterministic and never opens a network connection."""
import json
import os
import threading
import time
from urllib.parse import urlsplit
import requests
from flask import Response, jsonify, request, session
from .policy import ROOT

CONCURRENCY = max(1, int(os.getenv("AI_MAX_CONCURRENCY", "4")))
SLOTS = threading.BoundedSemaphore(CONCURRENCY)
POLICY = (ROOT / "prompts/geography.txt").read_text(encoding="utf-8")
MAX_RESPONSE = 256 * 1024


def error(message, status):
    return jsonify(error={"message": message}), status


def answer(messages, course, stage, demo, context="", stream=False):
    provider = "mock" if demo else os.getenv("AI_PROVIDER", "mock")
    if provider == "mock":
        return f"【演示助手·模拟回答】请回到《{course['title']}》的“{course['stages'][stage-1]}”，选一处地图或材料上的证据，写下它支持哪个判断，再找一处可以检验这个判断的证据。"
    if provider != "openai-compatible":
        raise RuntimeError("AI 服务尚未配置")
    url = os.getenv("AI_ENDPOINT", "")
    key = os.getenv("AI_API_KEY", "")
    model = os.getenv("AI_MODEL", "")
    parsed = urlsplit(url)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password or not key or not model:
        raise RuntimeError("AI 服务端点、模型或密钥尚未配置")
    timeout = max(1, min(120, int(os.getenv("AI_TIMEOUT_SECONDS", "30"))))
    system = f"{POLICY}\n当前课时：{course['title']}。当前环节：{course['stages'][stage-1]}。"
    if context:
        messages = [{"role": "user", "content": "页面提供的课堂资料及任务上下文：\n" + context}, *messages]
    payload = {"model": model, "messages": [{"role":"system","content":system}, *messages],
               "stream": stream, "temperature": 0.45, "max_tokens": 1024}
    # Retry only a connection timeout before the first request has reached the service.
    for attempt in range(2):
        try:
            response = requests.post(url, json=payload, headers={"Authorization":"Bearer "+key},
                                     allow_redirects=False, timeout=(min(timeout,4),timeout), stream=True)
            break
        except requests.ConnectTimeout:
            if attempt:
                raise
    if response.status_code != 200:
        response.close()
        raise requests.RequestException("upstream status")
    if stream:
        return LiveReply(response, timeout)
    with response:
        raw = bytearray()
        deadline = time.monotonic() + timeout
        for block in response.iter_content(4096):
            if time.monotonic() > deadline:
                raise requests.Timeout()
            raw.extend(block)
            if len(raw) > MAX_RESPONSE:
                raise requests.RequestException("upstream response size")
        try:
            result = json.loads(raw)["choices"][0]["message"]["content"]
        except (KeyError, TypeError, IndexError, ValueError):
            raise requests.RequestException("upstream response format") from None
        if not isinstance(result, str) or not result.strip():
            raise requests.RequestException("upstream returned no answer")
        return result


def packet(**fields):
    return json.dumps(fields,ensure_ascii=False) + "\n"


class LiveReply:
    """Translate upstream SSE into the historical browser's NDJSON protocol."""
    def __init__(self, response, timeout):
        self.response = response
        self.deadline = time.monotonic() + timeout
        self.closed = False

    def close(self):
        if not self.closed:
            self.closed = True
            try:
                self.response.close()
            finally:
                SLOTS.release()

    def packets(self):
        size = 0
        received = False
        finished = False
        line = bytearray()
        try:
            for chunk in self.response.iter_content(128):
                size += len(chunk)
                if time.monotonic() > self.deadline or size > MAX_RESPONSE:
                    raise requests.RequestException()
                line.extend(chunk)
                while b"\n" in line:
                    raw, _, tail = line.partition(b"\n")
                    line = bytearray(tail)
                    if not raw.startswith(b"data:"):
                        continue
                    value = raw[5:].strip()
                    if value == b"[DONE]":
                        finished = True
                        break
                    event = json.loads(value)
                    for choice in event.get("choices",[]):
                        delta = choice.get("delta") or choice.get("message") or {}
                        contents = delta.get("content")
                        if isinstance(contents,str) and contents:
                            received = True
                            yield packet(type="delta",text=contents)
                        if choice.get("finish_reason"):
                            finished = True
                if finished:
                    break
            if received and finished:
                yield packet(type="done")
            else:
                yield packet(type="error",message="AI 回答中断，请稍后重试")
        except (ValueError,TypeError,AttributeError,requests.RequestException):
            yield packet(type="error",message="AI 回答中断，请稍后重试")
        finally:
            self.close()


def install(app, db, setting, registry, student_required, teacher_required, demo):
    defaults = {str(r["id"]): [True]*4 for r in registry}
    with db() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS ai_usage(username TEXT NOT NULL, stamp INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS ai_usage_stamp ON ai_usage(stamp);
        CREATE INDEX IF NOT EXISTS ai_usage_user ON ai_usage(username,stamp);
        """)
    @app.get("/api/classroom/ai")
    def get_policy():
        with db() as conn:
            return jsonify(rules=setting(conn, "ai_rules", defaults))
    @app.post("/api/classroom/ai")
    @teacher_required
    def set_policy():
        body = request.get_json(silent=True) or {}
        if not isinstance(body, dict) or str(body.get("course")) not in defaults:
            return error("请选择已注册的课时", 400)
        stages = body.get("stages")
        if not isinstance(stages, list) or len(stages) != 4 or any(type(v) is not bool for v in stages):
            return error("须设置四个环节的 AI 开关",400)
        with db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            rules = {**defaults, **setting(conn,"ai_rules",{}), str(body["course"]):stages}
            conn.execute("INSERT INTO settings VALUES('ai_rules',?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json",
                         (json.dumps(rules),))
        return jsonify(ok=True,rules=rules)
    @app.post("/api/ai")
    @student_required
    def inquiry():
        body = request.get_json(silent=True)
        if not isinstance(body, dict):
            return error("请求格式错误",400)
        course = next((r for r in registry if body.get("course") in (r["id"],str(r["id"]),r["code"],r["key"])), None)
        stage = body.get("stage")
        if not course or type(stage) is not int or not 1 <= stage <= 4:
            return error("请从已开放的课时环节提问",400)
        messages = body.get("messages")
        if not isinstance(messages, list) or not 1 <= len(messages) <= 24:
            return error("对话长度不正确",400)
        clean, context = [], []
        for item in messages:
            if not isinstance(item,dict) or item.get("role") not in ("system","user","assistant") or not isinstance(item.get("content"),str):
                return error("消息格式不正确",400)
            if item["role"] == "system":
                context.append(item["content"][:4000])
            else:
                clean.append({"role":item["role"], "content":item["content"][:8000]})
        if not clean or clean[-1]["role"] != "user" or sum(len(m["content"]) for m in clean)>32000:
            return error("请缩短提问后重新发送",400)
        with db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            gates = setting(conn, "gates", {}).get(course["key"], [False]*4)
            if not setting(conn,"courses",{}).get(course["key"]) or not gates[stage-1] or not setting(conn,"ai_rules",defaults).get(str(course["id"]), [False]*4)[stage-1]:
                return error("教师尚未开放本课时、环节或 AI 助手",403)
            if course["id"] == 6 and not conn.execute(
                    "SELECT 1 FROM lesson6_judgments73 j JOIN users u ON j.username=u.username AND j.epoch=u.account_epoch33 WHERE j.username=? AND j.stage='initial'",
                    (session["username"],)).fetchone():
                return error("请先留下并冻结自己的初次判断",403)
            now = int(time.time())
            conn.execute("DELETE FROM ai_usage WHERE stamp<?", (now-86400,))
            limits = ((60,int(os.getenv("AI_REQUESTS_PER_MINUTE","12"))), (86400,int(os.getenv("AI_DAILY_LIMIT","60"))))
            for window,limit in limits:
                count = conn.execute("SELECT count(*) FROM ai_usage WHERE username=? AND stamp>=?",
                                     (session["username"], now-window)).fetchone()[0]
                if count >= limit:
                    return error("本时段 AI 使用次数已满，可以继续独立作答", 429)
            if not SLOTS.acquire(blocking=False):
                return error("助手正在回答其他同学，请稍后重试",429)
            try:
                conn.execute("INSERT INTO ai_usage VALUES(?,?)", (session["username"],now))
                conn.commit()
            except Exception:
                SLOTS.release()
                raise
        live = None
        try:
            result = answer(clean, course, stage, demo, "\n".join(context)[:8000], bool(body.get("stream")))
            if isinstance(result, LiveReply):
                live = result
                streaming = Response(live.packets(), mimetype="application/x-ndjson",
                                     headers={"X-Accel-Buffering": "no"})
                streaming.call_on_close(live.close)
                return streaming
        except requests.Timeout:
            return error("AI 响应超时，已保存的作品仍可继续编辑",504)
        except requests.RequestException:
            return error("AI 服务暂时不可用，可以继续提交本课作品",502)
        except RuntimeError:
            return error("AI 服务尚未配置，请联系教师",503)
        finally:
            if live is None:
                SLOTS.release()
        if body.get("stream"):
            chunks = [packet(type="delta",text=result[i:i+100]) for i in range(0,len(result),100)]
            return Response([*chunks,packet(type="done")], mimetype="application/x-ndjson",
                            headers={"X-Accel-Buffering":"no"})
        return jsonify(choices=[{"message":{"role":"assistant","content":result}}])
