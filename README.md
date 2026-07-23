# Jason Suhari's Blog Labs

Reproducible code, data, browser captures, and claim boundaries for Jason
Matthew Suhari's technical articles.

The articles are the explanations. This repository is the evidence.

## Labs

| Lab | Canonical article | What is reproducible |
| --- | --- | --- |
| [Mapbox 3D City Review](labs/mapbox-3d-city-review/) | [I Turned Manhattan Into a Video Game Cutscene With Mapbox](https://blog.jasonsuhari.com/i-turned-manhattan-into-a-video-game-cutscene-with-mapbox) | Five-city Mapbox GL JS lab, browser capture, runtime evidence, schema, and review protocol |
| [Orangeboard Attention Simulation](labs/orangeboard-attention-simulation/) | [I Built a Tiny San Francisco So Fake Commuters Could Roast My Billboard](https://blog.jasonsuhari.com/i-built-a-tiny-san-francisco-so-fake-commuters-could-roast-my-billboard) | Repository audit, live captures, grounded data counts, simulation constants, and claim boundary |
| [GridBash Launch History](labs/gridbash-launch-history/) | [How GridBash Got 130 GitHub Stars in 13 Days](https://blog.jasonsuhari.com/how-gridbash-got-130-github-stars-in-13-days) | Timestamped star history, public-history snapshot, collector, verifier, and exact chart |
| [Neural Network Bit Flip](labs/neural-network-bit-flip/) | [I Flipped One Bit in a Neural Network](https://blog.jasonsuhari.com/i-flipped-one-bit-in-a-neural-network) | 35,840-candidate search, Colab notebook, result tables, controls, hashes, and verifier |
| [QR-Contained Website](labs/qr-contained-website/) | [Can an Entire Website Fit Inside One QR Code?](https://blog.jasonsuhari.com/can-an-entire-website-fit-inside-one-qr-code) | QR builder, payload, decoded website, four error-correction variants, browser verification, and benchmark |

## Downloadable charts

The [chart package](charts/) contains SVG or PNG graphics plus the exact CSV or
JSON behind them. Stable release downloads are attached to each GitHub release.

- GridBash star history through star 130
- Neural-network accuracy and prediction collapse after one stored bit changes
- Orangeboard grounded, modeled, heuristic, and unestablished signal inventory

Every chart may be embedded with attribution to the corresponding canonical
article. The numbers may be reused under the data license; the claim boundaries
must travel with them.

## Reproduction

Each lab has its own README and verifier. The labs deliberately use different
toolchains because they reproduce different systems:

- Node.js for public-history and browser-artifact checks
- Python and PyTorch for the bit-flip search
- Plain HTML, CSS, and JavaScript for the Mapbox review lab
- Playwright for browser evidence

No Mapbox, OpenAI, Kaggle, Hugging Face, or other account token is included in
this repository. Where a service token is required, the relevant README states
the minimum safe configuration and the verifier checks that token-shaped
strings were not written into evidence.

## Citation

Use the repository-level [`CITATION.cff`](CITATION.cff), or cite the canonical
article and the exact release used. Archived releases and a DOI are published
through Zenodo.

## Licenses

- Original code in this repository: [MIT](LICENSE)
- Original results, charts, and documentation: [CC BY 4.0](DATA_LICENSE.md)
- Third-party datasets, models, libraries, maps, and trademarks remain subject
  to their original terms. This repository does not relicense them.
