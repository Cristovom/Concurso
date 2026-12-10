"""Integration checks for the API. SQLite and the test accounts live in a temporary folder."""
import concurrent.futures
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path
import socket


class Accounts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = tempfile.TemporaryDirectory()
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        cls.url = f"http://127.0.0.1:{port}/api/"
        cls.server = subprocess.Popen(
            [sys.executable, "-B", "-m", "uvicorn", "api:app", "--port", str(port), "--log-level", "warning"],
            cwd=Path(__file__).resolve().parents[1] / "servidor",
            env={**os.environ, "RT_DATA":cls.data.name},
        )
        for _ in range(100):
            try:
                cls.call("backups")
                return
            except urllib.error.URLError:
                time.sleep(0.05)
        cls.tearDownClass()
        raise RuntimeError("Falha ao iniciar API")

    @classmethod
    def tearDownClass(cls):
        cls.server.terminate()
        cls.server.wait(10)
        cls.data.cleanup()

    @classmethod
    def call(cls, route, token=None, data=None):
        headers = {"Content-Type":"application/json"}
        if token:
            headers["Authorization"] = "Bearer " + token
        request = urllib.request.Request(cls.url+route, data=None if data is None else json.dumps(data).encode(), headers=headers)
        try:
            with urllib.request.urlopen(request,timeout=10) as response:
                assert response.headers["Cache-Control"]=="no-store"
                return response.status,json.load(response)
        except urllib.error.HTTPError as error:
            return error.code,None

    def create(self, user):
        status,result = self.call("register",data={"name":user,"password":"Exemplo sem uso real"})
        self.assertEqual(status,200)
        return result["token"]

    def test_isolation_and_explicit_logout(self):
        first = self.create("primeiro")
        other = self.create("outro")
        self.assertEqual(self.call("login",data={"name":"outro","password":"Outra senha teste"})[0],401)
        self.assertEqual(self.call("backups")[0],401)
        self.assertEqual(self.call("backups",first,{"parent":0,"snapshot":{}})[0],400)
        upload={"parent":0,"snapshot":{"schema":"revisati-full-v1","flash":{},"values":{}}}
        self.assertEqual(self.call("backups",first,upload)[0],200)
        self.assertEqual(self.call("backups/1",other)[0],404)
        self.assertEqual(self.call("backups",other),(200,[]))
        self.assertEqual(self.call("logout",first,{})[0],200)
        self.assertEqual(self.call("backups/1",first)[0],401)

    def test_concurrent_changes_and_retries(self):
        token=self.create("concorrencia")
        def send(value):
            return self.call("backups",token,{"parent":0,"snapshot":{
                "schema":"revisati-full-v1","flash":{},"values":{"revisati-active-profile-v1":value}}})[0]
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            results=list(pool.map(send,["iprejun","camara"]))
        self.assertEqual(sorted(results),[200,409])
        current=self.call("backups/1",token)[1]["snapshot"]["values"]["revisati-active-profile-v1"]
        self.assertEqual(send(current),200)
        self.assertEqual(len(self.call("backups",token)[1]),1)

if __name__ == "__main__":
    unittest.main()
