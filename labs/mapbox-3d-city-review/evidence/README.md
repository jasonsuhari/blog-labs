# Runtime evidence

The demo exports `mapbox-3d-city-evidence.json` after a six-second camera test. Validate its shape against `mapbox-3d-city-evidence.schema.json`, then keep the browser, GPU, viewport, device-pixel ratio, city, weather, and lighting fields attached to any quoted performance number.

The checked-in run rendered Lower Manhattan at 1440 by 900 with Mapbox GL JS 3.26.0 and recorded no exported Mapbox, page, or network errors. It used Chrome's SwiftShader software renderer; the 24.87-second first idle and two-frame camera sample describe that constrained automated environment, not normal hardware-accelerated Mapbox performance.

The implementation and static checks are still reproducible:

```powershell
node --check ..\demo\app.js
node ..\demo\verify-demo.mjs
node .\verify-evidence.mjs
```

To collect new live evidence, follow `../demo/README.md`, click **Measure 6 seconds**, then click **Export evidence**. The automated path is `../demo/capture-evidence.mjs`; provide a public token through `MAPBOX_PUBLIC_TOKEN` rather than putting it in a file inside this package.
