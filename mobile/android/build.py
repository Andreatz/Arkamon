"""Crea e verifica l'APK a partire dalla build web per GitHub Pages."""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DIST = ROOT / "dist"
TOOLS = Path(os.environ["ANDROID_BUILD_TOOLS"])
PLATFORM = Path(os.environ["ANDROID_PLATFORM_JAR"])
JDK = Path(os.environ["JAVA_HOME"]) / "bin"
KEY = Path(os.environ["ARKAMON_KEYSTORE"])
EXT = ".exe" if os.name == "nt" else ""
JAVA = JDK / ("java" + EXT)
AAPT = TOOLS / ("aapt2" + EXT)
SIGNER = [JAVA, "-jar", TOOLS / "lib/apksigner.jar"]


def run(*args):
    subprocess.run(args, check=True)


def build(target):
    index = DIST / "index.html"
    if 'src="/Arkamon/assets/' not in index.read_text(encoding="utf-8"):
        raise SystemExit("Compila il sito con GITHUB_PAGES=true prima di creare l'APK.")
    files = [index, DIST / "ui/arkamon-app.webmanifest", DIST / "ui/arkamon-app.png",
             DIST / "ui/arkamon-app-192.png", DIST / "ui/arkamon-app-32.png"]
    files.extend(p for p in (DIST / "assets").rglob("*") if p.is_file())
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as temp:
        out = Path(temp)
        shutil.copytree(HERE / "res", out / "res")
        icon = out / "res/drawable-nodpi/arkamon_art.png"
        icon.parent.mkdir(parents=True)
        shutil.copyfile(DIST / "ui/arkamon-app.png", icon)
        unsigned = out / "unsigned.apk"
        aligned = out / "aligned.apk"
        signed = out / "signed.apk"
        run(AAPT, "compile", "--dir", out / "res", "-o", out / "res.zip")
        run(AAPT, "link", "-I", PLATFORM, "--manifest", HERE / "AndroidManifest.xml",
            "-o", unsigned, out / "res.zip")
        classes = out / "classes"
        classes.mkdir()
        run(JDK / ("javac" + EXT), "-encoding", "UTF-8", "-source", "8", "-target", "8",
            "-bootclasspath", PLATFORM, "-d", classes, HERE / "MainActivity.java")
        run(JAVA, "-cp", TOOLS / "lib/d8.jar", "com.android.tools.r8.D8", "--min-api", "26",
            "--lib", PLATFORM, "--output", out, *classes.rglob("*.class"))
        with ZipFile(unsigned, "a", compression=ZIP_DEFLATED) as apk:
            apk.write(out / "classes.dex", "classes.dex")
            for file in files:
                apk.write(file, "assets/" + file.relative_to(DIST).as_posix())
        run(TOOLS / ("zipalign" + EXT), "-f", "4", unsigned, aligned)
        run(*SIGNER, "sign", "--ks", KEY, "--ks-pass", "env:ARKAMON_KEY_PASSWORD",
            "--out", signed, aligned)
        run(*SIGNER, "verify", "--verbose", signed)
        with ZipFile(signed) as apk:
            for file in files:
                if apk.read("assets/" + file.relative_to(DIST).as_posix()) != file.read_bytes():
                    raise ValueError(file)
        signed.replace(target)
        print(f"{target} ({len(files)} file web verificati)")


if __name__ == "__main__":
    build(Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "output/Arkamon.apk")
