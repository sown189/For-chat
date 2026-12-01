import unittest
from threading import Event
from loop import run_loop

class LoopTests(unittest.TestCase):
    def test_tasks(self):
        for n in range(20):
            with self.subTest(task=n):
                actions=iter([{"action":"type","text":str(n)},{"action":"done"}])
                output=[]
                result=run_loop(str(n),lambda:"mock screen",lambda *a:next(actions),lambda a:a,output.append,lambda a:True,Event())
                self.assertEqual(result,"done")
                self.assertEqual(output,[{"action":"type","text":str(n)}])
    def test_stop(self):
        stop=Event()
        def decide(*args):
            stop.set()
            return {"action":"click"}
        self.assertEqual(run_loop("test",lambda:"screen",decide,lambda a:a,lambda a:self.fail("executed after stop"),lambda a:True,stop),"stopped")
if __name__=="__main__":
    unittest.main()
