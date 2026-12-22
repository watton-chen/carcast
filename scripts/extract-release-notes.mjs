import { readFileSync, writeFileSync } from 'node:fs';

const tag = process.env.RELEASE_TAG || 'v1.16.1';
const ver = process.env.PKG_VER || tag.replace(/^v/, '');
const code = process.env.VERSION_CODE || '';
const outPath = process.argv[2] || 'release-assets/RELEASE_NOTES.md';

const changelog = readFileSync('CHANGELOG.md', 'utf8');
const escaped = ver.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const headerRe = new RegExp(`^## \\[${escaped}\\][^\\n]*\\r?\\n`, 'm');
const headerMatch = headerRe.exec(changelog);
let section = `JY Cast ${tag} 稳定版发布。`;
if (headerMatch) {
  const start = headerMatch.index + headerMatch[0].length;
  const rest = changelog.slice(start);
  const nextHeader = rest.search(/^## \[/m);
  section = (nextHeader === -1 ? rest : rest.slice(0, nextHeader)).trim();
}

const buildSuffix = code ? `（Build ${code}）` : '';
const notes = `## JY Cast ${tag}${buildSuffix}

${section}

---

### 下载与安装说明
- **Android 正式版（推荐）**：\`JYCast-${tag}-release.apk\`（Android 10+，\`arm64-v8a\`，固定开发/发布签名支持无缝覆盖升级）
- **Android 调试版**：\`JYCast-${tag}-debug.apk\`
- **iOS 安装包（iOS 16+）**：\`JYCast-${tag}-ios-unsigned.ipa\`（含 ReplayKit 60fps 录屏扩展，支持 AltStore / SideStore / TrollStore / Xcode 签名安装）
- **完整性校验**：下载 \`SHA256SUMS.txt\` 核对 APK / IPA SHA-256 哈希
- **CarCast SDK（GitHub Packages）**：\`@watton-chen/carcast-sdk@${ver}\`
`;

writeFileSync(outPath, notes, 'utf8');
console.log(`Generated release notes for ${tag} -> ${outPath} (${notes.length} bytes)`);
