set -e
export JAVA_HOME='C:/wbapk/jdk'
export PATH="/c/wbapk/jdk/bin:$PATH"
cd /c/wbapk
rm -rf out && mkdir -p out/gen out/classes out/dex

echo "[1/7] aapt2 compile"
./bt/android-14/aapt2.exe compile --dir proj/res -o out/res.zip

echo "[2/7] aapt2 link"
./bt/android-14/aapt2.exe link -o out/base.apk \
  -I plat/android-34/android.jar \
  --manifest proj/AndroidManifest.xml \
  -R out/res.zip -A proj/assets \
  --java out/gen --auto-add-overlay \
  --min-sdk-version 21 --target-sdk-version 33 \
  --version-code 1 --version-name 5.3

echo "[3/7] javac"
find proj/java out/gen -name "*.java" > out/srcs.txt
javac -source 8 -target 8 -encoding UTF-8 -nowarn \
  -classpath plat/android-34/android.jar -d out/classes @out/srcs.txt
echo "  classes: $(find out/classes -name '*.class' | wc -l)"

echo "[4/7] d8"
(cd out/classes && jar cf ../classes.jar .)
./bt/android-14/d8.bat --lib plat/android-34/android.jar --min-api 21 --output out/dex out/classes.jar
ls -lh out/dex

echo "[5/7] merge dex + zipalign"
cp out/base.apk out/unsigned.apk
python merge_dex.py
./bt/android-14/zipalign.exe -f -p 4 out/unsigned.apk out/aligned.apk

echo "[6/7] keystore"
if [ ! -f hyrule.keystore ]; then
  keytool -genkeypair -keystore hyrule.keystore -storetype PKCS12 \
    -alias hyrule -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass hyrule2026 -keypass hyrule2026 \
    -dname "CN=Hyrule Map, OU=Personal, O=JohnTang, L=Jincheng, ST=Shanxi, C=CN" >/dev/null 2>&1
  echo "  keystore created"
fi

echo "[7/7] sign"
./bt/android-14/apksigner.bat sign --ks hyrule.keystore --ks-pass pass:hyrule2026 \
  --key-pass pass:hyrule2026 --v1-signing-enabled true --v2-signing-enabled true \
  --out out/hyrule-map.apk out/aligned.apk

echo "--- verify ---"
./bt/android-14/apksigner.bat verify -v out/hyrule-map.apk | head -5
ls -lh out/hyrule-map.apk
