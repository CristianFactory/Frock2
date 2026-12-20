/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "1d447c76e99b54b72ab423cbd3f20a56"
  }, {
    "url": "pwa-512x512.png",
    "revision": "265fd5be495471811394759ba6a4ec83"
  }, {
    "url": "pwa-192x192.png",
    "revision": "02c2c54244469d6560641e3f0be87569"
  }, {
    "url": "privacy.html",
    "revision": "bb50de251dcee67b6bb9e2def493785d"
  }, {
    "url": "privacy-policy.html",
    "revision": "deb1263827ad2a0ce7078aac9154d5d0"
  }, {
    "url": "index.html",
    "revision": "6ebc810f99e24b4e3b6c0ce0b9943cd3"
  }, {
    "url": "favicon.svg",
    "revision": "ee4f9ddcb3c5ecd3dd4c9054e86026af"
  }, {
    "url": "favicon.ico",
    "revision": "c5b7488de189d39061fe4cf0a37aff28"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "c7e3b2107e8be9faa3317ae62a426667"
  }, {
    "url": "flock-collection/preview.html",
    "revision": "d4fd39645c4465070f9ea85eeb8defb5"
  }, {
    "url": "flock-collection/illustrations/chicken_050.png",
    "revision": "1d90cf707a954dcbe2209eccdc0df0f8"
  }, {
    "url": "flock-collection/illustrations/chicken_049.png",
    "revision": "69c622a8aebd98f02b52b3aa923bd721"
  }, {
    "url": "flock-collection/illustrations/chicken_048.png",
    "revision": "a05306eb9352132960197ce631507d29"
  }, {
    "url": "flock-collection/illustrations/chicken_047.png",
    "revision": "b34f2f029805b0979e1d7c6d8befd96a"
  }, {
    "url": "flock-collection/illustrations/chicken_046.png",
    "revision": "f4247c367db4bdb662392db80c2c9ce4"
  }, {
    "url": "flock-collection/illustrations/chicken_045.png",
    "revision": "5617405ce46d8434360695c4bcb1b5d9"
  }, {
    "url": "flock-collection/illustrations/chicken_044.png",
    "revision": "29905ca2d6d676762c2dd3192385035f"
  }, {
    "url": "flock-collection/illustrations/chicken_043.png",
    "revision": "2dd0c56a502d44f92666dcdefbdcc688"
  }, {
    "url": "flock-collection/illustrations/chicken_042.png",
    "revision": "6e4b052b4c8aa163daa976aa3ccd838e"
  }, {
    "url": "flock-collection/illustrations/chicken_041.png",
    "revision": "a50db89c88892e7232c30b1b11ca59d3"
  }, {
    "url": "flock-collection/illustrations/chicken_040.png",
    "revision": "8d0bd0202e6281d39d410bcb55e9a836"
  }, {
    "url": "flock-collection/illustrations/chicken_039.png",
    "revision": "4c089a39241d58b11ee83fa13f5f55ed"
  }, {
    "url": "flock-collection/illustrations/chicken_038.png",
    "revision": "8819cd6bc505d1fb60aaacfb3d5ace43"
  }, {
    "url": "flock-collection/illustrations/chicken_037.png",
    "revision": "3bfeec46afcee87abfabd6b8e27a5672"
  }, {
    "url": "flock-collection/illustrations/chicken_036.png",
    "revision": "0bd245d4e5b24253a2018bc8222c6eec"
  }, {
    "url": "flock-collection/illustrations/chicken_035.png",
    "revision": "30d49ecafdda6ccc835b46bb1feb59e5"
  }, {
    "url": "flock-collection/illustrations/chicken_034.png",
    "revision": "ad2752a54d67ae1086d7b8be372ab721"
  }, {
    "url": "flock-collection/illustrations/chicken_033.png",
    "revision": "916e4b118f8969c6599649ce7beb7f2a"
  }, {
    "url": "flock-collection/illustrations/chicken_032.png",
    "revision": "6c568e6faba4d0ac3322b29fb84dbd9f"
  }, {
    "url": "flock-collection/illustrations/chicken_031.png",
    "revision": "c9150e594b4ff5fe1e8bc8d91288af2a"
  }, {
    "url": "flock-collection/illustrations/chicken_030.png",
    "revision": "991e8859faf7075be9f7581bfa7299a1"
  }, {
    "url": "flock-collection/illustrations/chicken_029.png",
    "revision": "5e6b19d286f84166120fbd1e9e0ba370"
  }, {
    "url": "flock-collection/illustrations/chicken_028.png",
    "revision": "ae0cad16b13e61d66e6fdf34ef02a677"
  }, {
    "url": "flock-collection/illustrations/chicken_027.png",
    "revision": "19ee6655fbd72d2ce861c25ebe177f2c"
  }, {
    "url": "flock-collection/illustrations/chicken_026.png",
    "revision": "e489de7ab676e784706fcfa906740e5b"
  }, {
    "url": "flock-collection/illustrations/chicken_025.png",
    "revision": "9e425224bf878d28313c940e707ed944"
  }, {
    "url": "flock-collection/illustrations/chicken_024.png",
    "revision": "74d65152d67710913a4b5b87b6b8b5ed"
  }, {
    "url": "flock-collection/illustrations/chicken_023.png",
    "revision": "fa2c4b13bebd539d8332af7076ce7e01"
  }, {
    "url": "flock-collection/illustrations/chicken_022.png",
    "revision": "0d3ebf1d2c2786681dac8b6774177e9c"
  }, {
    "url": "flock-collection/illustrations/chicken_021.png",
    "revision": "5a736ad6083457538002cccfa0d89e54"
  }, {
    "url": "flock-collection/illustrations/chicken_020.png",
    "revision": "b43b2e17f15b349a3f28bcf39aa32f69"
  }, {
    "url": "flock-collection/illustrations/chicken_019.png",
    "revision": "468ca75fb8d069373a9fffb4d33cf33c"
  }, {
    "url": "flock-collection/illustrations/chicken_018.png",
    "revision": "e1ef20eb9e3567db511243198b4b3806"
  }, {
    "url": "flock-collection/illustrations/chicken_017.png",
    "revision": "703b69cb7376bf2844cb40d0843109dc"
  }, {
    "url": "flock-collection/illustrations/chicken_016.png",
    "revision": "8f37b0053dd7cb372519a5a6fab0df7a"
  }, {
    "url": "flock-collection/illustrations/chicken_015.png",
    "revision": "2a32b36aec2d38d252e3950127547624"
  }, {
    "url": "flock-collection/illustrations/chicken_014.png",
    "revision": "749d019c32f0de60d496778b811c8010"
  }, {
    "url": "flock-collection/illustrations/chicken_013.png",
    "revision": "d30441bbeb466849927179a165b67e36"
  }, {
    "url": "flock-collection/illustrations/chicken_012.png",
    "revision": "2fdcc7b42aee78cebe04ca49112afa03"
  }, {
    "url": "flock-collection/illustrations/chicken_011.png",
    "revision": "251db6dfca4ff87489e5df9825ad65d7"
  }, {
    "url": "flock-collection/illustrations/chicken_010.png",
    "revision": "ff53fda0eec6bafca8c0136cf699f563"
  }, {
    "url": "flock-collection/illustrations/chicken_009.png",
    "revision": "4f7f15e15bbb21d5f4b2a952458d0be1"
  }, {
    "url": "flock-collection/illustrations/chicken_008.png",
    "revision": "90500a7c82be40aa55394d43cb81f771"
  }, {
    "url": "flock-collection/illustrations/chicken_007.png",
    "revision": "0921d6488148035b22415d7db9d6e745"
  }, {
    "url": "flock-collection/illustrations/chicken_006.png",
    "revision": "dc271fc3d6200085b06e5d60b1287981"
  }, {
    "url": "flock-collection/illustrations/chicken_005.png",
    "revision": "34c139d45c2a589518461319a225128b"
  }, {
    "url": "flock-collection/illustrations/chicken_004.png",
    "revision": "a24d5ada76dc11b0e863a566d35880d9"
  }, {
    "url": "flock-collection/illustrations/chicken_003.png",
    "revision": "66fffbb1d88d664332a4a6d38777f2f7"
  }, {
    "url": "flock-collection/illustrations/chicken_002.png",
    "revision": "191b6eacfeb7e409bfc842c4bbff3483"
  }, {
    "url": "flock-collection/illustrations/chicken_001.png",
    "revision": "0d6a795f91d9bf94562f630cd18f6bac"
  }, {
    "url": "flock-collection/badges/poultry_master.png",
    "revision": "4f69142adbdc42acf6337a2cdbbf658a"
  }, {
    "url": "flock-collection/badges/explorer.png",
    "revision": "4547ec66c5f4667151d0df512a6fc286"
  }, {
    "url": "flock-collection/badges/expert.png",
    "revision": "a743449ed7b7929f6cb3b315c0eb55bc"
  }, {
    "url": "assets/web-lmK3o4rU.js",
    "revision": null
  }, {
    "url": "assets/web-h-Ps8A2f.js",
    "revision": null
  }, {
    "url": "assets/web-DIQkfcjb.js",
    "revision": null
  }, {
    "url": "assets/web-DCzcM_q4.js",
    "revision": null
  }, {
    "url": "assets/web-CejDTYKn.js",
    "revision": null
  }, {
    "url": "assets/web-Ceh1806n.js",
    "revision": null
  }, {
    "url": "assets/web-BTzVUhc9.js",
    "revision": null
  }, {
    "url": "assets/web-BR6RvdUi.js",
    "revision": null
  }, {
    "url": "assets/web-B0SPHmQb.js",
    "revision": null
  }, {
    "url": "assets/index-DTVcHII1.js",
    "revision": null
  }, {
    "url": "assets/index-BwlDs8J6.css",
    "revision": null
  }, {
    "url": "assets/images/splash-icon.png",
    "revision": null
  }, {
    "url": "assets/images/icon.png",
    "revision": null
  }, {
    "url": "assets/images/favicon.png",
    "revision": null
  }, {
    "url": "assets/images/android-icon-monochrome.png",
    "revision": null
  }, {
    "url": "assets/images/android-icon-foreground.png",
    "revision": null
  }, {
    "url": "assets/images/android-icon-background.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Interfaz_m_vil_FLOCK_para_granjas_av_colas_a9628ead.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "c7e3b2107e8be9faa3317ae62a426667"
  }, {
    "url": "favicon.svg",
    "revision": "ee4f9ddcb3c5ecd3dd4c9054e86026af"
  }, {
    "url": "pwa-192x192.png",
    "revision": "02c2c54244469d6560641e3f0be87569"
  }, {
    "url": "pwa-512x512.png",
    "revision": "265fd5be495471811394759ba6a4ec83"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "1d447c76e99b54b72ab423cbd3f20a56"
  }, {
    "url": "manifest.webmanifest",
    "revision": "070d36ff086f5451ae334df352020cf2"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
