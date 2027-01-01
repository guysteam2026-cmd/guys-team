import importlib.util, pathlib, tempfile, zipfile, unittest
spec=importlib.util.spec_from_file_location('archive',pathlib.Path(__file__).with_name('stage-game-archive.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class Archive(unittest.TestCase):
 def test_stage(self):
  with tempfile.TemporaryDirectory() as d:
   root=pathlib.Path(d);archive=root/'qa.zip';commit='a'*40
   with zipfile.ZipFile(archive,'w') as z:
    z.comment=commit.encode();z.writestr('hub/games/flingverse/index.html','<title>Fixture</title>');z.writestr('hub/games/flingverse/assets/x.js','export {}');z.writestr('hub/games/cursebound/index.html','ignore');z.writestr('hub/games/flingverse/.env','not copied')
   self.assertEqual(m.stage(archive,commit,root/'out')[0]['files'],2)
   with self.assertRaises(ValueError):m.stage(archive,'b'*40,root/'bad')
   with zipfile.ZipFile(archive,'a') as z:z.writestr('hub/games/flingverse/../evil.js','bad')
   with self.assertRaises(ValueError):m.stage(archive,commit,root/'bad')
 def test_single_html(self):
  with tempfile.TemporaryDirectory() as d:
   root=pathlib.Path(d);archive=root/'qa.zip';commit='a'*40
   with zipfile.ZipFile(archive,'w') as z:
    z.comment=commit.encode();z.writestr('tiny/index.html','unbuilt');z.writestr('tiny/Compiled.html','reviewed');z.writestr('tiny/src/main.ts','secret')
   m.stage(archive,commit,root/'out','tiny-mayhem','Compiled.html')
   self.assertEqual((root/'out/tiny-mayhem'/commit/'index.html').read_text(),'reviewed')
if __name__=='__main__':unittest.main()
