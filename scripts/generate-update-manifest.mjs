import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const repo = process.env.GITHUB_REPOSITORY || 'watton-chen/carcast';
const tag = process.env.RELEASE_TAG || 'v2.5.3';
const versionName = process.env.PKG_VER || tag.replace(/^v/, '');
const versionCode = Number.parseInt(process.env.VERSION_CODE || '2503', 10);
const assetsDir = process.argv[2] || 'release-assets';
const outUpdatePath = join(assetsDir, 'update.json');
const outAltStorePath = join(assetsDir, 'altstore-source.json');

const apkName = `JYCast-${tag}-release.apk`;
const apkPath = join(assetsDir, apkName);
const ipaName = `JYCast-${tag}-ios-unsigned.ipa`;
const ipaPath = join(assetsDir, ipaName);
const notesPath = join(assetsDir, 'RELEASE_NOTES.md');

function sha256File(filePath) {
  const hash = createHash('sha256');
  hash.update(readFileSync(filePath));
  return hash.digest('hex').toLowerCase();
}

function extractCompactReleaseNotes() {
  if (existsSync(notesPath)) {
    const raw = readFileSync(notesPath, 'utf8');
    // 去掉顶部的标题行和底部的“下载与安装说明”，仅保留面向用户的人话更新要点
    const body = raw
      .replace(/^##\s+JY Cast[^\n]*\n+/i, '')
      .split(/\n---\n/)[0]
      .trim();
    if (body.length > 0) return body;
  }
  return `JY Cast ${tag} 稳定版更新。`;
}

if (!existsSync(apkPath)) {
  console.error(`Missing release APK at ${apkPath}`);
  process.exit(1);
}

const apkStat = statSync(apkPath);
const apkSha256 = sha256File(apkPath);
const publishedAt = new Date().toISOString();
const releaseNotes = extractCompactReleaseNotes();
const directApkUrl = `https://github.com/${repo}/releases/download/${tag}/${apkName}`;

const updateManifest = {
  schemaVersion: 1,
  channel: 'stable',
  versionCode,
  versionName,
  tag,
  publishedAt,
  minSupportedVersionCode: 2100,
  forceUpdate: false,
  releaseNotes,
  android: {
    apkName,
    apkUrl: directApkUrl,
    mirrorUrls: [
      `https://ghfast.top/${directApkUrl}`,
      `https://gh-proxy.com/${directApkUrl}`,
    ],
    sha256: apkSha256,
    sizeBytes: apkStat.size,
    abi: 'arm64-v8a',
  },
};

if (existsSync(ipaPath)) {
  const ipaStat = statSync(ipaPath);
  const directIpaUrl = `https://github.com/${repo}/releases/download/${tag}/${ipaName}`;
  updateManifest.ios = {
    ipaName,
    ipaUrl: directIpaUrl,
    sha256: sha256File(ipaPath),
    sizeBytes: ipaStat.size,
  };

  // 生成 AltStore / SideStore 标准源清单，方便 iPhone 侧载用户无线更新
  const altStoreSource = {
    name: 'JY Cast 官方源',
    identifier: 'com.carcast.altstore.source',
    subtitle: '极越车载投屏与座舱伴侣 · 官方直发无线更新源',
    website: `https://github.com/${repo}`,
    sourceURL: `https://github.com/${repo}/releases/latest/download/altstore-source.json`,
    apps: [
      {
        name: 'JY Cast',
        bundleIdentifier: 'com.carcast.ios',
        developerName: 'JY Cast',
        subtitle: '60fps 极越车载投屏与智慧座舱',
        localizedDescription: '免装车机 App，局域网 60fps 极速投屏与座舱影音互联。',
        tintColor: '7D4CF6',
        versions: [
          {
            version: versionName,
            date: publishedAt.slice(0, 10),
            localizedDescription: releaseNotes,
            downloadURL: directIpaUrl,
            size: ipaStat.size,
            minOSVersion: '16.0',
          },
        ],
      },
    ],
  };
  writeFileSync(outAltStorePath, JSON.stringify(altStoreSource, null, 2) + '\n', 'utf8');
  console.log(`Generated ${basename(outAltStorePath)} (${ipaName}, ${ipaStat.size} bytes)`);
}

writeFileSync(outUpdatePath, JSON.stringify(updateManifest, null, 2) + '\n', 'utf8');
console.log(
  `Generated ${basename(outUpdatePath)} -> v${versionName} (Build ${versionCode}, sha256=${apkSha256.slice(0, 12)}..., ${apkStat.size} bytes)`,
);
