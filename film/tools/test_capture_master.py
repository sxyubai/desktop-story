"""Small real-codec checks for the two capture modes, using disposable media."""
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import cv2
import numpy as np

import audio
from capture_master import Master, Pointer, SUPPORTED_FPS, sample_at
from studio_effects import mouse_parts, render
from studio_paths import FFMPEG
from retake_video import assemble
from studio_tape import write_tape
from retake import Shelf


class CaptureTests(unittest.TestCase):
    def setUp(self):
        d = TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.root = Path(d.name)

    def test_no_fake_upscale(self):
        journal = Master(self.root/"out.mp4", (128,72), 2)
        with journal.stream:
            real = np.zeros((72,128,3),np.uint8)
            journal.push(cv2.imencode(".png",real)[1].tobytes(),0,True)
            with self.assertRaisesRegex(RuntimeError,"源帧尺寸"):
                journal.encode(.3,60,False)

    def test_resized_workbench_has_real_source_dimensions(self):
        import json
        video = self.root/"sample.mp4"
        native = Master(video,(128,72),1,fitted=True)
        with native.stream:
            for t,shape in [(0,(54,96)),(.1,(72,128)),(.16,(90,160))]:
                data = cv2.imencode(".jpg",np.full((*shape,3),177,np.uint8))[1].tobytes()
                native.push(data,t,True)
            native.encode(.25,120,False)
        stats = json.loads((self.root/"capture.json").read_text(encoding="utf8"))
        self.assertEqual(stats["sourceSizes"],[[96,54],[128,72],[160,90]])
        self.assertIsNone(stats["source"])
        self.assertEqual(stats["output"],[128,72])
        self.assertEqual((stats["frames"],stats["browserFrames"]),(30,3))
        cap = cv2.VideoCapture(str(video))
        try:
            self.assertEqual(cap.get(cv2.CAP_PROP_FPS),120)
            self.assertEqual(cap.get(cv2.CAP_PROP_FRAME_COUNT),30)
        finally:
            cap.release()

    def test_actual_hotspots_and_pause(self):
        p = Pointer(dict(samples=[[-1,10,20,0,-1,-3],[31,30,40,0,-1,-3],[900,70,90,1,0,0],
                                  [910,70,90,-1,0,0]],icons=[]),2)
        self.assertEqual(p.at(15),(38,54,0))
        self.assertEqual(p.at(750),(58,74,0))
        self.assertIsNone(p.at(925))

    def test_drag_has_two_events_no_early_release(self):
        for original in audio.MOUSE_BANK:
            press, release = mouse_parts(original,48000)
            self.assertLess(len(press),.03*48000)
            self.assertGreater(np.max(abs(release)),.05)
            self.assertTrue(abs(release[:64]).max()<.06)
        events=[dict(at=200,kind="click",system="w11",pair=1,gain=.6),
                dict(at=1320,kind="release",system="w11",pair=1,gain=.6,held=1120)]
        wav = render(events,0,1.7,self.root/"effects.json")
        pcm=np.frombuffer(wav[44:],"<i2")
        self.assertTrue(pcm[200*48:224*48].any())
        self.assertFalse(pcm[225*48:1320*48].any())
        self.assertTrue(pcm[1320*48:1360*48].any())

    def test_90_fps_rounding(self):
        self.assertEqual([sample_at(i,90) for i in range(4)],[0,533,1067,1600])
        self.assertEqual(sum(sample_at(i+1,90)-sample_at(i,90) for i in range(90000)),48000000)

    def test_supported_rates_on_one_shelf(self):
        shelf = Shelf(self.root)
        for fps in SUPPORTED_FPS:
            with self.subTest(fps=fps):
                file=shelf.new("manual")
                subprocess.run([str(FFMPEG),"-v","error","-f","lavfi","-i",
                                f"color=c=green:s=128x72:r={fps}:duration=1",
                                "-f","lavfi","-i","sine=frequency=440:sample_rate=48000:duration=1",
                                "-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac",str(file)],check=True)
                size=[128,72]
                camera=dict(fps=fps,output=size,keys=[],omit=[])
                write_tape(file,dict(version=1,configs={"a":{}},baseline={"active":"a","computers":{"a":{}}},
                                    labels={"a":"test"},camera=camera,frames=fps,events=[]))
                self.assertEqual(shelf.describe(file.parent.name)["fps"],fps)
                output=file.with_name("edited.mp4")
                self.assertTrue(assemble(file,file,output,first=3,end=13,total=fps,length=5,size=size,fps=fps))
                cap=cv2.VideoCapture(str(output))
                try:
                    self.assertEqual(cap.get(cv2.CAP_PROP_FRAME_COUNT),fps-5)
                    self.assertEqual(cap.get(cv2.CAP_PROP_FPS),fps)
                finally:
                    cap.release()
                data=subprocess.check_output([str(FFMPEG),"-v","error","-i",str(output),"-vn",
                                              "-ac","1","-ar","48000","-f","s16le","-"])
                self.assertLess(abs(len(data)//2-(fps-5)*48000/fps),1025)
        self.assertEqual({item["fps"] for item in shelf.list()},set(SUPPORTED_FPS))


if __name__=="__main__":
    unittest.main()
