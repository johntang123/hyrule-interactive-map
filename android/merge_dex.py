import shutil, zipfile
shutil.copy('out/base.apk', 'out/unsigned.apk')
with zipfile.ZipFile('out/unsigned.apk', 'a', zipfile.ZIP_STORED) as z:
    z.write('out/dex/classes.dex', 'classes.dex')
print('  dex merged')
