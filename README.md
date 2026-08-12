# Game of Life

Conway's Game of Life in the browser. Pick a Life 1.05 (`.lif`) pattern file and
a universe size on the welcome screen and the pattern runs on a canvas, or hand
it a `.zip` of `.lif` files to benchmark them one after another and export the
timings.

Vite + React, plain JSX. No router, no state library, no CSS framework.

```
npm install
npm run dev      # dev server
npm run build    # production build
npm run preview  # serve the build
npm run lint     # oxlint
```

See [CLAUDE.md](CLAUDE.md) for how the code is organised.

## The program running on MAX3.LIF
![A gif of the program running in MAX3.LIF](assets/max3_example.gif)
## Results on a simple Benchmark
### Firefox
![An image showing the results on a simple benchmark on Firefox](assets/firefox_benchmark_results.png)
### Chromite
![An image showing the results on a simple benchmark on Chromite](assets/chromite_benchmark_results.png)