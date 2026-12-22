# @watton-chen/carcast-sdk

Official TypeScript & Browser SDK for building custom HTML cockpit sites and interactive live wallpapers hosted by **JY Cast**.

## Install from GitHub Packages

Add the GitHub Packages registry to your project's `.npmrc`:

```ini
@watton-chen:registry=https://npm.pkg.github.com
```

Then install:

```bash
npm install @watton-chen/carcast-sdk
```

## Quick Usage

```ts
import {
  getInfo,
  getConfig,
  listMediaRoots,
  listMedia,
  getMediaStreamUrl,
  openCast,
  openPortal,
  openMedia
} from '@watton-chen/carcast-sdk';

const host = await getInfo();
console.log('Connected to JY Cast:', host.version);

const roots = await listMediaRoots();
if (roots.length > 0) {
  const { items } = await listMedia(roots[0].id);
  console.log('Media items:', items.length);
}
```

Or use the global bundle served directly by JY Cast at `/carcast-sdk.js`:

```html
<script src="/carcast-sdk.js"></script>
<script>
  CarCast.getInfo().then((info) => console.log(info));
</script>
```
