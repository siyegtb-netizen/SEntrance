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
    "revision": "f0a6d453229f6e8d2de32d336f1d0e7e"
  }, {
    "url": "pwa-512x512.png",
    "revision": "e913076aebb9371020853ce3536e73c2"
  }, {
    "url": "pwa-192x192.png",
    "revision": "a104494081368062082a8fe60cfc9785"
  }, {
    "url": "index.html",
    "revision": "fc7a0371957597907ebe77d61c553f26"
  }, {
    "url": "icon.svg",
    "revision": "80e74c8b0b85bb5df0ab3dcca381c723"
  }, {
    "url": "icon-maskable.svg",
    "revision": "166d45a7e1a0af88bf8ad0142013158a"
  }, {
    "url": "favicon.ico",
    "revision": "c3eefee2ccc7a3ae0e37eed739bd3c0b"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "fc46b11edcb40ec0dced992510b26d4b"
  }, {
    "url": "src/assets/images/enhanced_portrait_background_1795319390764.jpg",
    "revision": "02063a8c32b7d24af828b8e46b873a4f"
  }, {
    "url": "src/assets/images/enhanced_app_background_1795788658222.jpg",
    "revision": "3dee1723fb9532ae1896c802027e365a"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-Bt5RzHPb.js",
    "revision": null
  }, {
    "url": "assets/index-ZWCA9ugV.js",
    "revision": null
  }, {
    "url": "assets/index-BFT7-kgZ.css",
    "revision": null
  }, {
    "url": "assets/enhanced_app_background_1795788658222-2CE8WNlU.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/images__5__27d854aa.jpeg",
    "revision": null
  }, {
    "url": "assets/aistudio/images__4__c4fb5282.jpeg",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f224bd7b_75fd342a.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/image_bbad5ed4_dbbf4125.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/image_7fd14655_a762e6ed.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261227-001043_12ebfb5f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261224-150526_fbdf9012.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261224-150419_704a84ba.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261216-081902_d7c48c6f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261129-214030_ac9109cf.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261129-210641_fbee3421.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261129-201745_2e153030.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261129-201733_39880149.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261129-201709_b08d2b40.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261129-201653_9c523b45.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_20261129-185310_70b9ba06.png",
    "revision": null
  }, {
    "url": "assets/aistudio/IMG_20260906_215622_958_5c2efd86.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/20261121_165003_5ee3d566.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "fc46b11edcb40ec0dced992510b26d4b"
  }, {
    "url": "favicon.ico",
    "revision": "c3eefee2ccc7a3ae0e37eed739bd3c0b"
  }, {
    "url": "icon-maskable.svg",
    "revision": "166d45a7e1a0af88bf8ad0142013158a"
  }, {
    "url": "icon.svg",
    "revision": "80e74c8b0b85bb5df0ab3dcca381c723"
  }, {
    "url": "pwa-192x192.png",
    "revision": "a104494081368062082a8fe60cfc9785"
  }, {
    "url": "pwa-512x512.png",
    "revision": "e913076aebb9371020853ce3536e73c2"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "f0a6d453229f6e8d2de32d336f1d0e7e"
  }, {
    "url": "manifest.json",
    "revision": "9d7edca8296f15b8a2ac82cc3c460864"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("/index.html"), {
    denylist: [/^\/api\//]
  }));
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
