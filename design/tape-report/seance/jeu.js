/* Fabriqué par fabriquer.sh : partition, particules et sons repris de l’app. */
var Jeu = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // node_modules/@capacitor/core/dist/index.js
  var ExceptionCode, CapacitorException, getPlatformId, createCapacitor, initCapacitorGlobal, Capacitor, registerPlugin, WebPlugin, encode, decode, CapacitorCookiesPluginWeb, CapacitorCookies, readBlobAsBase64, normalizeHttpHeaders, buildUrlParams, buildRequestInit, CapacitorHttpPluginWeb, CapacitorHttp;
  var init_dist = __esm({
    "node_modules/@capacitor/core/dist/index.js"() {
      (function(ExceptionCode2) {
        ExceptionCode2["Unimplemented"] = "UNIMPLEMENTED";
        ExceptionCode2["Unavailable"] = "UNAVAILABLE";
      })(ExceptionCode || (ExceptionCode = {}));
      CapacitorException = class extends Error {
        constructor(message, code, data) {
          super(message);
          this.message = message;
          this.code = code;
          this.data = data;
        }
      };
      getPlatformId = (win) => {
        var _a, _b;
        if (win === null || win === void 0 ? void 0 : win.androidBridge) {
          return "android";
        } else if ((_b = (_a = win === null || win === void 0 ? void 0 : win.webkit) === null || _a === void 0 ? void 0 : _a.messageHandlers) === null || _b === void 0 ? void 0 : _b.bridge) {
          return "ios";
        } else {
          return "web";
        }
      };
      createCapacitor = (win) => {
        const capCustomPlatform = win.CapacitorCustomPlatform || null;
        const cap = win.Capacitor || {};
        const Plugins = cap.Plugins = cap.Plugins || {};
        const getPlatform = () => {
          return capCustomPlatform !== null ? capCustomPlatform.name : getPlatformId(win);
        };
        const isNativePlatform = () => getPlatform() !== "web";
        const isPluginAvailable = (pluginName) => {
          const plugin = registeredPlugins.get(pluginName);
          if (plugin === null || plugin === void 0 ? void 0 : plugin.platforms.has(getPlatform())) {
            return true;
          }
          if (getPluginHeader(pluginName)) {
            return true;
          }
          return false;
        };
        const getPluginHeader = (pluginName) => {
          var _a;
          return (_a = cap.PluginHeaders) === null || _a === void 0 ? void 0 : _a.find((h) => h.name === pluginName);
        };
        const handleError = (err) => win.console.error(err);
        const registeredPlugins = /* @__PURE__ */ new Map();
        const registerPlugin2 = (pluginName, jsImplementations = {}) => {
          const registeredPlugin = registeredPlugins.get(pluginName);
          if (registeredPlugin) {
            console.warn(`Capacitor plugin "${pluginName}" already registered. Cannot register plugins twice.`);
            return registeredPlugin.proxy;
          }
          const platform = getPlatform();
          const pluginHeader = getPluginHeader(pluginName);
          let jsImplementation;
          const loadPluginImplementation = async () => {
            if (!jsImplementation && platform in jsImplementations) {
              jsImplementation = typeof jsImplementations[platform] === "function" ? jsImplementation = await jsImplementations[platform]() : jsImplementation = jsImplementations[platform];
            } else if (capCustomPlatform !== null && !jsImplementation && "web" in jsImplementations) {
              jsImplementation = typeof jsImplementations["web"] === "function" ? jsImplementation = await jsImplementations["web"]() : jsImplementation = jsImplementations["web"];
            }
            return jsImplementation;
          };
          const createPluginMethod = (impl, prop) => {
            var _a, _b;
            if (pluginHeader) {
              const methodHeader = pluginHeader === null || pluginHeader === void 0 ? void 0 : pluginHeader.methods.find((m) => prop === m.name);
              if (methodHeader) {
                if (methodHeader.rtype === "promise") {
                  return (options) => cap.nativePromise(pluginName, prop.toString(), options);
                } else {
                  return (options, callback) => cap.nativeCallback(pluginName, prop.toString(), options, callback);
                }
              } else if (impl) {
                return (_a = impl[prop]) === null || _a === void 0 ? void 0 : _a.bind(impl);
              }
            } else if (impl) {
              return (_b = impl[prop]) === null || _b === void 0 ? void 0 : _b.bind(impl);
            } else {
              throw new CapacitorException(`"${pluginName}" plugin is not implemented on ${platform}`, ExceptionCode.Unimplemented);
            }
          };
          const createPluginMethodWrapper = (prop) => {
            let remove;
            const wrapper = (...args) => {
              const p = loadPluginImplementation().then((impl) => {
                const fn = createPluginMethod(impl, prop);
                if (fn) {
                  const p2 = fn(...args);
                  remove = p2 === null || p2 === void 0 ? void 0 : p2.remove;
                  return p2;
                } else {
                  throw new CapacitorException(`"${pluginName}.${prop}()" is not implemented on ${platform}`, ExceptionCode.Unimplemented);
                }
              });
              if (prop === "addListener") {
                p.remove = async () => remove();
              }
              return p;
            };
            wrapper.toString = () => `${prop.toString()}() { [capacitor code] }`;
            Object.defineProperty(wrapper, "name", {
              value: prop,
              writable: false,
              configurable: false
            });
            return wrapper;
          };
          const addListener = createPluginMethodWrapper("addListener");
          const removeListener = createPluginMethodWrapper("removeListener");
          const addListenerNative = (eventName, callback) => {
            const call = addListener({ eventName }, callback);
            const remove = async () => {
              const callbackId = await call;
              removeListener({
                eventName,
                callbackId
              }, callback);
            };
            const p = new Promise((resolve) => call.then(() => resolve({ remove })));
            p.remove = async () => {
              console.warn(`Using addListener() without 'await' is deprecated.`);
              await remove();
            };
            return p;
          };
          const proxy = new Proxy({}, {
            get(_, prop) {
              switch (prop) {
                // https://github.com/facebook/react/issues/20030
                case "$$typeof":
                  return void 0;
                case "toJSON":
                  return () => ({});
                case "addListener":
                  return pluginHeader ? addListenerNative : addListener;
                case "removeListener":
                  return removeListener;
                default:
                  return createPluginMethodWrapper(prop);
              }
            }
          });
          Plugins[pluginName] = proxy;
          registeredPlugins.set(pluginName, {
            name: pluginName,
            proxy,
            platforms: /* @__PURE__ */ new Set([...Object.keys(jsImplementations), ...pluginHeader ? [platform] : []])
          });
          return proxy;
        };
        if (!cap.convertFileSrc) {
          cap.convertFileSrc = (filePath) => filePath;
        }
        cap.getPlatform = getPlatform;
        cap.handleError = handleError;
        cap.isNativePlatform = isNativePlatform;
        cap.isPluginAvailable = isPluginAvailable;
        cap.registerPlugin = registerPlugin2;
        cap.Exception = CapacitorException;
        cap.DEBUG = !!cap.DEBUG;
        cap.isLoggingEnabled = !!cap.isLoggingEnabled;
        return cap;
      };
      initCapacitorGlobal = (win) => win.Capacitor = createCapacitor(win);
      Capacitor = /* @__PURE__ */ initCapacitorGlobal(typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
      registerPlugin = Capacitor.registerPlugin;
      WebPlugin = class {
        constructor() {
          this.listeners = {};
          this.retainedEventArguments = {};
          this.windowListeners = {};
        }
        addListener(eventName, listenerFunc) {
          let firstListener = false;
          const listeners = this.listeners[eventName];
          if (!listeners) {
            this.listeners[eventName] = [];
            firstListener = true;
          }
          this.listeners[eventName].push(listenerFunc);
          const windowListener = this.windowListeners[eventName];
          if (windowListener && !windowListener.registered) {
            this.addWindowListener(windowListener);
          }
          if (firstListener) {
            this.sendRetainedArgumentsForEvent(eventName);
          }
          const remove = async () => this.removeListener(eventName, listenerFunc);
          const p = Promise.resolve({ remove });
          return p;
        }
        async removeAllListeners() {
          this.listeners = {};
          for (const listener in this.windowListeners) {
            this.removeWindowListener(this.windowListeners[listener]);
          }
          this.windowListeners = {};
        }
        notifyListeners(eventName, data, retainUntilConsumed) {
          const listeners = this.listeners[eventName];
          if (!listeners) {
            if (retainUntilConsumed) {
              let args = this.retainedEventArguments[eventName];
              if (!args) {
                args = [];
              }
              args.push(data);
              this.retainedEventArguments[eventName] = args;
            }
            return;
          }
          listeners.forEach((listener) => listener(data));
        }
        hasListeners(eventName) {
          var _a;
          return !!((_a = this.listeners[eventName]) === null || _a === void 0 ? void 0 : _a.length);
        }
        registerWindowListener(windowEventName, pluginEventName) {
          this.windowListeners[pluginEventName] = {
            registered: false,
            windowEventName,
            pluginEventName,
            handler: (event) => {
              this.notifyListeners(pluginEventName, event);
            }
          };
        }
        unimplemented(msg = "not implemented") {
          return new Capacitor.Exception(msg, ExceptionCode.Unimplemented);
        }
        unavailable(msg = "not available") {
          return new Capacitor.Exception(msg, ExceptionCode.Unavailable);
        }
        async removeListener(eventName, listenerFunc) {
          const listeners = this.listeners[eventName];
          if (!listeners) {
            return;
          }
          const index = listeners.indexOf(listenerFunc);
          this.listeners[eventName].splice(index, 1);
          if (!this.listeners[eventName].length) {
            this.removeWindowListener(this.windowListeners[eventName]);
          }
        }
        addWindowListener(handle) {
          window.addEventListener(handle.windowEventName, handle.handler);
          handle.registered = true;
        }
        removeWindowListener(handle) {
          if (!handle) {
            return;
          }
          window.removeEventListener(handle.windowEventName, handle.handler);
          handle.registered = false;
        }
        sendRetainedArgumentsForEvent(eventName) {
          const args = this.retainedEventArguments[eventName];
          if (!args) {
            return;
          }
          delete this.retainedEventArguments[eventName];
          args.forEach((arg) => {
            this.notifyListeners(eventName, arg);
          });
        }
      };
      encode = (str) => encodeURIComponent(str).replace(/%(2[346B]|5E|60|7C)/g, decodeURIComponent).replace(/[()]/g, escape);
      decode = (str) => str.replace(/(%[\dA-F]{2})+/gi, decodeURIComponent);
      CapacitorCookiesPluginWeb = class extends WebPlugin {
        async getCookies() {
          const cookies = document.cookie;
          const cookieMap = {};
          cookies.split(";").forEach((cookie) => {
            if (cookie.length <= 0)
              return;
            let [key, value] = cookie.replace(/=/, "CAP_COOKIE").split("CAP_COOKIE");
            key = decode(key).trim();
            value = decode(value).trim();
            cookieMap[key] = value;
          });
          return cookieMap;
        }
        async setCookie(options) {
          try {
            const encodedKey = encode(options.key);
            const encodedValue = encode(options.value);
            const expires = options.expires ? `; expires=${options.expires.replace("expires=", "")}` : "";
            const path = (options.path || "/").replace("path=", "");
            const domain = options.url != null && options.url.length > 0 ? `domain=${options.url}` : "";
            document.cookie = `${encodedKey}=${encodedValue || ""}${expires}; path=${path}; ${domain};`;
          } catch (error) {
            return Promise.reject(error);
          }
        }
        async deleteCookie(options) {
          try {
            document.cookie = `${options.key}=; Max-Age=0`;
          } catch (error) {
            return Promise.reject(error);
          }
        }
        async clearCookies() {
          try {
            const cookies = document.cookie.split(";") || [];
            for (const cookie of cookies) {
              document.cookie = cookie.replace(/^ +/, "").replace(/=.*/, `=;expires=${(/* @__PURE__ */ new Date()).toUTCString()};path=/`);
            }
          } catch (error) {
            return Promise.reject(error);
          }
        }
        async clearAllCookies() {
          try {
            await this.clearCookies();
          } catch (error) {
            return Promise.reject(error);
          }
        }
      };
      CapacitorCookies = registerPlugin("CapacitorCookies", {
        web: () => new CapacitorCookiesPluginWeb()
      });
      readBlobAsBase64 = async (blob) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const base64String = reader.result;
          resolve(base64String.indexOf(",") >= 0 ? base64String.split(",")[1] : base64String);
        };
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(blob);
      });
      normalizeHttpHeaders = (headers = {}) => {
        const originalKeys = Object.keys(headers);
        const loweredKeys = Object.keys(headers).map((k) => k.toLocaleLowerCase());
        const normalized = loweredKeys.reduce((acc, key, index) => {
          acc[key] = headers[originalKeys[index]];
          return acc;
        }, {});
        return normalized;
      };
      buildUrlParams = (params, shouldEncode = true) => {
        if (!params)
          return null;
        const output = Object.entries(params).reduce((accumulator, entry) => {
          const [key, value] = entry;
          let encodedValue;
          let item;
          if (Array.isArray(value)) {
            item = "";
            value.forEach((str) => {
              encodedValue = shouldEncode ? encodeURIComponent(str) : str;
              item += `${key}=${encodedValue}&`;
            });
            item.slice(0, -1);
          } else {
            encodedValue = shouldEncode ? encodeURIComponent(value) : value;
            item = `${key}=${encodedValue}`;
          }
          return `${accumulator}&${item}`;
        }, "");
        return output.substr(1);
      };
      buildRequestInit = (options, extra = {}) => {
        const output = Object.assign({ method: options.method || "GET", headers: options.headers }, extra);
        const headers = normalizeHttpHeaders(options.headers);
        const type = headers["content-type"] || "";
        if (typeof options.data === "string") {
          output.body = options.data;
        } else if (type.includes("application/x-www-form-urlencoded")) {
          const params = new URLSearchParams();
          for (const [key, value] of Object.entries(options.data || {})) {
            params.set(key, value);
          }
          output.body = params.toString();
        } else if (type.includes("multipart/form-data") || options.data instanceof FormData) {
          const form = new FormData();
          if (options.data instanceof FormData) {
            options.data.forEach((value, key) => {
              form.append(key, value);
            });
          } else {
            for (const key of Object.keys(options.data)) {
              form.append(key, options.data[key]);
            }
          }
          output.body = form;
          const headers2 = new Headers(output.headers);
          headers2.delete("content-type");
          output.headers = headers2;
        } else if (type.includes("application/json") || typeof options.data === "object") {
          output.body = JSON.stringify(options.data);
        }
        return output;
      };
      CapacitorHttpPluginWeb = class extends WebPlugin {
        /**
         * Perform an Http request given a set of options
         * @param options Options to build the HTTP request
         */
        async request(options) {
          const requestInit = buildRequestInit(options, options.webFetchExtra);
          const urlParams = buildUrlParams(options.params, options.shouldEncodeUrlParams);
          const url = urlParams ? `${options.url}?${urlParams}` : options.url;
          const response = await fetch(url, requestInit);
          const contentType = response.headers.get("content-type") || "";
          let { responseType = "text" } = response.ok ? options : {};
          if (contentType.includes("application/json")) {
            responseType = "json";
          }
          let data;
          let blob;
          switch (responseType) {
            case "arraybuffer":
            case "blob":
              blob = await response.blob();
              data = await readBlobAsBase64(blob);
              break;
            case "json":
              data = await response.json();
              break;
            case "document":
            case "text":
            default:
              data = await response.text();
          }
          const headers = {};
          response.headers.forEach((value, key) => {
            headers[key] = value;
          });
          return {
            data,
            headers,
            status: response.status,
            url: response.url
          };
        }
        /**
         * Perform an Http GET request given a set of options
         * @param options Options to build the HTTP request
         */
        async get(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "GET" }));
        }
        /**
         * Perform an Http POST request given a set of options
         * @param options Options to build the HTTP request
         */
        async post(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "POST" }));
        }
        /**
         * Perform an Http PUT request given a set of options
         * @param options Options to build the HTTP request
         */
        async put(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "PUT" }));
        }
        /**
         * Perform an Http PATCH request given a set of options
         * @param options Options to build the HTTP request
         */
        async patch(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "PATCH" }));
        }
        /**
         * Perform an Http DELETE request given a set of options
         * @param options Options to build the HTTP request
         */
        async delete(options) {
          return this.request(Object.assign(Object.assign({}, options), { method: "DELETE" }));
        }
      };
      CapacitorHttp = registerPlugin("CapacitorHttp", {
        web: () => new CapacitorHttpPluginWeb()
      });
    }
  });

  // node_modules/@capacitor/haptics/dist/esm/definitions.js
  var ImpactStyle, NotificationType;
  var init_definitions = __esm({
    "node_modules/@capacitor/haptics/dist/esm/definitions.js"() {
      (function(ImpactStyle2) {
        ImpactStyle2["Heavy"] = "HEAVY";
        ImpactStyle2["Medium"] = "MEDIUM";
        ImpactStyle2["Light"] = "LIGHT";
      })(ImpactStyle || (ImpactStyle = {}));
      (function(NotificationType2) {
        NotificationType2["Success"] = "SUCCESS";
        NotificationType2["Warning"] = "WARNING";
        NotificationType2["Error"] = "ERROR";
      })(NotificationType || (NotificationType = {}));
    }
  });

  // node_modules/@capacitor/haptics/dist/esm/web.js
  var web_exports = {};
  __export(web_exports, {
    HapticsWeb: () => HapticsWeb
  });
  var HapticsWeb;
  var init_web = __esm({
    "node_modules/@capacitor/haptics/dist/esm/web.js"() {
      init_dist();
      init_definitions();
      HapticsWeb = class extends WebPlugin {
        constructor() {
          super(...arguments);
          this.selectionStarted = false;
        }
        async impact(options) {
          const pattern = this.patternForImpact(options === null || options === void 0 ? void 0 : options.style);
          this.vibrateWithPattern(pattern);
        }
        async notification(options) {
          const pattern = this.patternForNotification(options === null || options === void 0 ? void 0 : options.type);
          this.vibrateWithPattern(pattern);
        }
        async vibrate(options) {
          const duration = (options === null || options === void 0 ? void 0 : options.duration) || 300;
          this.vibrateWithPattern([duration]);
        }
        async selectionStart() {
          this.selectionStarted = true;
        }
        async selectionChanged() {
          if (this.selectionStarted) {
            this.vibrateWithPattern([70]);
          }
        }
        async selectionEnd() {
          this.selectionStarted = false;
        }
        patternForImpact(style = ImpactStyle.Heavy) {
          if (style === ImpactStyle.Medium) {
            return [43];
          } else if (style === ImpactStyle.Light) {
            return [20];
          }
          return [61];
        }
        patternForNotification(type = NotificationType.Success) {
          if (type === NotificationType.Warning) {
            return [30, 40, 30, 50, 60];
          } else if (type === NotificationType.Error) {
            return [27, 45, 50];
          }
          return [35, 65, 21];
        }
        vibrateWithPattern(pattern) {
          if (navigator.vibrate) {
            navigator.vibrate(pattern);
          } else {
            throw this.unavailable("Browser does not support the vibrate API");
          }
        }
      };
    }
  });

  // ../design/tape-report/seance/jeu.entree.ts
  var jeu_entree_exports = {};
  __export(jeu_entree_exports, {
    Effets: () => Effets,
    club: () => club,
    cumuler: () => cumuler,
    ecrirePartition: () => ecrirePartition,
    record: () => record,
    score: () => score,
    sound: () => sound
  });

  // src/native/runtime.ts
  init_dist();
  function isNativeCapacitor() {
    try {
      return Capacitor.isNativePlatform();
    } catch {
      return false;
    }
  }

  // src/poc/cinemaMeta.js
  var GENRE_META = {
    ACT: { code: "ACT", tmdbId: 28, name: "Action", bg: "#E4572E", ink: "#FFFFFF" },
    AVE: { code: "AVE", tmdbId: 12, name: "Aventure", bg: "#D08C3A", ink: "#141518" },
    ANI: { code: "ANI", tmdbId: 16, name: "Animation", bg: "#FF9F1C", ink: "#141518" },
    COM: { code: "COM", tmdbId: 35, name: "Com\xE9die", bg: "#F4C430", ink: "#141518" },
    CRI: { code: "CRI", tmdbId: 80, name: "Crime", bg: "#4A4E57", ink: "#FFFFFF" },
    DOC: { code: "DOC", tmdbId: 99, name: "Documentaire", bg: "#B3A88E", ink: "#141518" },
    DRA: { code: "DRA", tmdbId: 18, name: "Drame", bg: "#3D6FD8", ink: "#FFFFFF" },
    FAM: { code: "FAM", tmdbId: 10751, name: "Familial", bg: "#8CCB4F", ink: "#141518" },
    FAN: { code: "FAN", tmdbId: 14, name: "Fantastique", bg: "#2E9C6C", ink: "#FFFFFF" },
    GUE: { code: "GUE", tmdbId: 10752, name: "Guerre", bg: "#6B7A3A", ink: "#FFFFFF" },
    HIS: { code: "HIS", tmdbId: 36, name: "Histoire", bg: "#8C5A3C", ink: "#FFFFFF" },
    HOR: { code: "HOR", tmdbId: 27, name: "Horreur", bg: "#B3122E", ink: "#FFFFFF" },
    MUS: { code: "MUS", tmdbId: 10402, name: "Musique", bg: "#D94F9C", ink: "#FFFFFF" },
    MYS: { code: "MYS", tmdbId: 9648, name: "Myst\xE8re", bg: "#4B5BA6", ink: "#FFFFFF" },
    ROM: { code: "ROM", tmdbId: 10749, name: "Romance", bg: "#F49AC1", ink: "#141518" },
    SF: { code: "SF", tmdbId: 878, name: "Science-fiction", bg: "#17A8C4", ink: "#141518" },
    THR: { code: "THR", tmdbId: 53, name: "Thriller", bg: "#7A2E8E", ink: "#FFFFFF" },
    WES: { code: "WES", tmdbId: 37, name: "Western", bg: "#8B4A2B", ink: "#FFFFFF" }
  };
  var GENRE_LIST = Object.values(GENRE_META);
  var TMDB_GENRE_ID_TO_CODE = Object.fromEntries(
    GENRE_LIST.map((g) => [g.tmdbId, g.code])
  );
  var LEGACY_THEME_TO_GENRE = {
    humor: "COM",
    gaming: "SF",
    sports: "ACT",
    science: "DOC",
    animals: "FAM",
    music: "MUS",
    irl: "AVE",
    culture: "DRA",
    cooking: "COM"
  };
  var GENRE_NAME_TO_CODE = Object.fromEntries(
    GENRE_LIST.map((g) => [g.name.toLowerCase(), g.code])
  );
  function resolveGenre(input) {
    if (input == null) return null;
    if (typeof input === "number" && TMDB_GENRE_ID_TO_CODE[input]) {
      return GENRE_META[TMDB_GENRE_ID_TO_CODE[input]];
    }
    const str = String(input).trim();
    if (!str) return null;
    const upper = str.toUpperCase();
    if (GENRE_META[upper]) return GENRE_META[upper];
    const lower = str.toLowerCase();
    if (GENRE_NAME_TO_CODE[lower]) return GENRE_META[GENRE_NAME_TO_CODE[lower]];
    if (LEGACY_THEME_TO_GENRE[lower]) return GENRE_META[LEGACY_THEME_TO_GENRE[lower]];
    const asNum = Number(str);
    if (Number.isFinite(asNum) && TMDB_GENRE_ID_TO_CODE[asNum]) {
      return GENRE_META[TMDB_GENRE_ID_TO_CODE[asNum]];
    }
    return null;
  }

  // src/components/rapport/partition.ts
  var virgule = (n) => String(Number(n.toFixed(2))).replace(".", ",");
  var entier = (n) => Math.round(n).toLocaleString("fr-FR");
  var ieme = (n) => n === 1 ? "1er" : `${n}e`;
  var AIDE = {
    visa_cnc: /exception/,
    version_us: /us/,
    passeport: /monde/,
    frisson: /genre/,
    label_art_essai: /ind/,
    director_cut: /marathon/,
    prime_time: /express/,
    marquee_cameo: /acteur/,
    cyanotype_auteur: /real/
  };
  var TRAITS = {
    visa_cnc: "Compte aussi comme fran\xE7ais",
    version_us: "Compte aussi comme am\xE9ricain",
    passeport: "Un pays de plus",
    frisson: "Compte aussi comme horreur",
    label_art_essai: "Compte aussi comme petite sortie",
    director_cut: "45 min de plus",
    prime_time: "45 min de moins",
    marquee_cameo: "Un acteur de plus au casting",
    cyanotype_auteur: "Un cin\xE9aste de plus"
  };
  function pari(code, sl, raison) {
    const rang = sl.rank != null ? `${ieme(sl.rank)} du box-office` : "Hors du Top 20";
    const [a, b] = [...raison.matchAll(/\((\d+)\)/g)].map((m) => Number(m[1]));
    switch (code) {
      case "premiere_seance":
        return { question: "Semaine de sortie ?", reponse: `Semaine ${sl.week_number}` };
      case "prolongation":
        return { question: "Mieux que la semaine d\u2019avant ?", reponse: a != null && b != null ? `${entier(a)} contre ${entier(b)}` : "Pas de chiffre la semaine d\u2019avant" };
      case "seance_privee":
        return { question: "Presque seul \xE0 l\u2019avoir programm\xE9 ?", reponse: raison.replace(/\s*\(.*$/, "") };
      case "file_attente": {
        const m = raison.match(/#(\d+).*\((\d+)/);
        return { question: "Dans les 3 plus programm\xE9s ?", reponse: m ? `${ieme(Number(m[1]))}, avec ${m[2]} joueur${m[2] === "1" ? "" : "s"}` : raison };
      }
      case "ventre_mou":
        return { question: "Entre la 11e et la 20e place ?", reponse: rang };
      case "echo":
        return { question: "D\xE9j\xE0 en salle la semaine d\u2019avant ?", reponse: `Semaine ${sl.week_number}` };
      case "increvable":
        return { question: "En salle depuis 3 semaines ?", reponse: `Semaine ${sl.week_number}` };
      case "plaisir_coupable":
        return { question: "Hors du Top 10 ?", reponse: /epic|legendary|mythic|iconic/i.test(sl.rarity_at_pull) ? `${rang}, semaine ${sl.week_number}` : `Tir\xE9e ${majuscule(sl.rarity_at_pull)}` };
      case "outsider":
        return { question: "Common ou Uncommon dans le Top 20 ?", reponse: /common/i.test(sl.rarity_at_pull) ? rang : `Tir\xE9e ${majuscule(sl.rarity_at_pull)}` };
      default:
        return { question: "Pari\u2026", reponse: raison };
    }
  }
  var majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  function detailCombo(detail) {
    const genre = detail.match(/^(\d+) films? ([A-Z]{2,3})\b/);
    if (genre) return `${genre[1]} films \xB7 ${resolveGenre(genre[2])?.name ?? genre[2]}`;
    return detail.replace(/\((\d)\+? films\)/, "\xB7 $1 films");
  }
  var codeJoue = (st) => st.copied_code ?? st.code;
  function ecrirePartition(score2) {
    const t = [];
    const foisEnDernier = [];
    const pose = (x, dans = t) => dans.push({ jetons: 0, plus: 0, fois: 1, ...x });
    const mesure = score2.metric_used === "seances" ? "s\xE9ances" : "entr\xE9es";
    const slots = [...score2.breakdown.slots].sort((a, b) => a.room_number - b.room_number);
    for (const sl of slots) {
      const salles = [sl.room_number];
      pose({ sorte: "film", salles, titre: sl.title, detail: sl.is_dead ? sl.dead_reason ?? "Pas \xE0 l\u2019affiche" : `Salle ${sl.room_number}` });
      if (sl.is_dead) continue;
      pose({ sorte: "jetons", salles, jetons: sl.metric_chips, gain: `+${sl.metric_chips}`, titre: sl.metric_value != null ? `${entier(sl.metric_value)} ${mesure}` : "Hors classement" });
      if (sl.top20_chips > 0) {
        const titre = sl.immunite_floor_applied ? "Laissez-passer" : `${ieme(sl.rank ?? 20)} du box-office`;
        pose({ sorte: "jetons", salles, jetons: sl.top20_chips, gain: `+${sl.top20_chips}`, titre });
      }
      if (sl.case_multi_add > 0) {
        pose({ sorte: "multi", salles, plus: sl.case_multi_add, gain: `+${virgule(sl.case_multi_add)}`, titre: `Bo\xEEtier ${sl.case_display_name}` });
      }
      if (sl.case_multi_times > 1) {
        pose({ sorte: "silence", salles, titre: `Bo\xEEtier ${sl.case_display_name}` }, foisEnDernier);
        pose({ sorte: "fois", salles, fois: sl.case_multi_times, gain: `\xD7${virgule(sl.case_multi_times)}`, titre: `Bo\xEEtier ${sl.case_display_name}` }, foisEnDernier);
      }
      sl.stickers.forEach((st, sticker) => {
        const code = codeJoue(st);
        const nom = st.copied_name ? `${st.name} : ${st.copied_name}` : st.name;
        const deja = { salles, sticker, titre: nom };
        if (st.family === "pari" || st.copied_code && !TRAITS[code] && !/^(ticket_stub|copie_zero|immunite_cut)$/.test(code)) {
          const { question, reponse } = pari(code, sl, st.reason);
          pose({ ...deja, sorte: "question", detail: question });
          if (!st.triggered) pose({ ...deja, sorte: "rate", detail: reponse, gain: "Rat\xE9" });
          else if (st.chips_add > 0) pose({ ...deja, sorte: "jetons", detail: "Repris de la semaine d\u2019avant", jetons: st.chips_add, gain: `+${st.chips_add}` });
          else pose({ ...deja, sorte: "multi", detail: reponse, plus: st.multi_add, gain: `+${virgule(st.multi_add)}` });
        } else if (st.multi_times > 1) {
          pose({ ...deja, sorte: "silence" }, foisEnDernier);
          pose({ ...deja, sorte: "fois", fois: st.multi_times, gain: `\xD7${virgule(st.multi_times)}` }, foisEnDernier);
        } else if (st.multi_add > 0) {
          pose({ ...deja, sorte: "multi", plus: st.multi_add, gain: `+${virgule(st.multi_add)}` });
        } else if (st.triggered && TRAITS[code]) {
          const qui = st.reason.match(/\(([^)]+)\)/)?.[1];
          pose({ ...deja, sorte: "trait", detail: qui ? code === "marquee_cameo" ? `${qui} entre au casting` : `R\xE9alis\xE9 aussi par ${qui}` : TRAITS[code] });
        } else {
          pose({ ...deja, sorte: "rate", detail: "Rien \xE0 copier", gain: "Rat\xE9" });
        }
      });
    }
    for (const c of [...score2.combos].sort((a, b) => a.multi_add - b.multi_add)) {
      const complices = slots.filter((sl) => c.surcharges_used > 0 && c.room_numbers.includes(sl.room_number)).flatMap((sl) => sl.stickers.map((st, i) => st.code === "carte_blanche" || AIDE[codeJoue(st)]?.test(c.code) ? `${sl.room_number}:${i}` : "")).filter(Boolean);
      pose({ sorte: "combo", salles: c.room_numbers, complices, titre: c.display_name, detail: detailCombo(c.detail), plus: c.multi_add, gain: `+${virgule(c.multi_add)}` });
    }
    return [...t, ...foisEnDernier];
  }
  function cumuler(partition) {
    let [jetons, plus, fois] = [0, 1, 1];
    return partition.map((t) => {
      jetons += t.jetons;
      plus += t.plus;
      fois *= t.fois;
      return { jetons, multi: Number((plus * fois).toFixed(4)) };
    });
  }

  // src/components/rapport/effets.ts
  var alea = (a, b) => a + Math.random() * (b - a);
  var MAX = 420;
  var Effets = class {
    constructor(toile) {
      this.toile = toile;
      this.c = toile.getContext("2d");
      const css = getComputedStyle(toile);
      const lire = (n) => css.getPropertyValue(n).trim();
      this.tons = {
        jetons: lire("--icon-teal"),
        papier: lire("--icon-cream"),
        multi: lire("--icon-coral"),
        or: lire("--icon-yellow"),
        f1: lire("--flame-1"),
        f2: lire("--flame-2"),
        f3: lire("--flame-3")
      };
      this.taille = new ResizeObserver(() => this.ajuster());
      this.taille.observe(toile);
      this.ajuster();
    }
    grains = [];
    feux = [];
    raf = 0;
    avant = 0;
    c;
    tons;
    taille;
    ajuster() {
      const d = Math.min(2, window.devicePixelRatio || 1);
      this.toile.width = this.toile.clientWidth * d;
      this.toile.height = this.toile.clientHeight * d;
      this.c.setTransform(d, 0, 0, d, 0, 0);
    }
    local(r) {
      const t = this.toile.getBoundingClientRect();
      return { x: r.left - t.left + r.width / 2, y: r.top - t.top + r.height / 2 };
    }
    ajouter(g) {
      if (this.grains.length >= MAX) return;
      this.grains.push({ vx: 0, vy: 0, rot: alea(0, 6.3), vr: alea(-7, 7), taille: 8, age: 0, vie: 0.8, ...g });
      if (!this.raf) {
        this.avant = performance.now();
        this.raf = requestAnimationFrame(this.pas);
      }
    }
    /** Gerbe à l'endroit d'un gain. */
    eclat(de, genre, n = 12) {
      const { x, y } = this.local(de);
      for (let i = 0; i < n; i++) {
        const a = alea(0, Math.PI * 2);
        const v = alea(90, 300);
        this.ajouter({
          forme: genre === "jetons" ? "ticket" : "etincelle",
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 110,
          ton: this.tons[i % 3 ? genre : "papier"],
          taille: alea(5, 9),
          vie: alea(0.45, 0.8)
        });
      }
    }
    /** Les tickets, ou les étincelles, filent de la cassette au compteur. */
    voler(de, vers, genre, n = 5) {
      const a = this.local(de);
      const b = this.local(vers);
      for (let i = 0; i < n; i++) {
        this.ajouter({
          forme: genre === "jetons" ? "ticket" : "etincelle",
          x: a.x,
          y: a.y,
          ton: this.tons[i % 2 ? "papier" : genre],
          taille: alea(7, 11),
          age: -i * 0.035,
          vie: 0.34,
          vol: { x0: a.x + alea(-12, 12), y0: a.y, x1: b.x + alea(-24, 24), y1: b.y, arc: alea(20, 80) * (i % 2 ? 1 : -1) }
        });
      }
    }
    /** Le public lance son pop-corn. */
    popcorn(n = 70) {
      const { clientWidth: l, clientHeight: h } = this.toile;
      for (let i = 0; i < n; i++) {
        this.ajouter({
          forme: "popcorn",
          x: alea(0, l),
          y: h + 14,
          vx: alea(-90, 90),
          vy: -alea(h * 0.75, h * 1.45),
          age: -alea(0, 0.5),
          ton: this.tons[i % 4 ? "papier" : "or"],
          taille: alea(6, 11),
          vie: 2.8
        });
      }
    }
    /** La pellicule brûle au-dessus de ces blocs ; force de 0 à 1. */
    feu(feux) {
      this.feux = feux;
      if (feux.length && !this.raf) {
        this.avant = performance.now();
        this.raf = requestAnimationFrame(this.pas);
      }
    }
    pas = (t) => {
      const dt = Math.min(0.04, (t - this.avant) / 1e3);
      this.avant = t;
      this.c.clearRect(0, 0, this.toile.clientWidth, this.toile.clientHeight);
      this.attiser(t / 1e3, dt);
      this.grains = this.grains.filter((g) => this.vivre(g, dt));
      this.raf = this.grains.length || this.feux.length ? requestAnimationFrame(this.pas) : 0;
    };
    /** Des langues de feu dessinées en trois couches, comme le reste du village, et quelques braises. */
    attiser(t, dt) {
      const { c } = this;
      const cadre = this.toile.getBoundingClientRect();
      for (const f of this.feux) {
        const z = f.zone();
        if (!z || !z.width) continue;
        const [x0, larg, pied] = [z.left - cadre.left + 13, z.width - 26, z.top - cadre.top + 3];
        for (const [k, ton] of [this.tons.f1, this.tons.f2, this.tons.f3].entries()) {
          const n = Math.max(3, Math.round(larg / (30 + k * 3)));
          const pas = larg / n;
          c.fillStyle = ton;
          c.beginPath();
          c.moveTo(x0, pied);
          for (let i = 0; i < n; i++) {
            const g = x0 + i * pas;
            const bord = 0.55 + 0.45 * Math.sin((i + 0.5) / n * Math.PI);
            const vif = 0.62 + 0.24 * Math.sin(t * 8.3 + i * 1.9 + k * 2.1) + 0.14 * Math.sin(t * 13.7 + i * 3.7 + k);
            const h = (34 + f.force * 58) * (1 - k * 0.29) * bord * vif;
            const pointe = g + pas / 2 + Math.sin(t * 5.1 + i * 2.3 + k) * pas * 0.32;
            c.bezierCurveTo(g - pas * 0.06, pied - h * 0.5, pointe - pas * 0.12, pied - h * 0.55, pointe, pied - h);
            c.bezierCurveTo(pointe + pas * 0.04, pied - h * 0.6, g + pas * 1.08, pied - h * 0.45, g + pas, pied - 2);
          }
          c.lineTo(x0 + larg, pied);
          c.closePath();
          c.fill();
        }
        if (Math.random() < dt * (5 + f.force * 14)) {
          this.ajouter({
            forme: "braise",
            x: x0 + alea(0, larg),
            y: pied - 18,
            vx: alea(-26, 26),
            vy: -alea(90, 190),
            ton: this.tons[Math.random() < 0.5 ? "f2" : "f3"],
            taille: alea(2, 4.5),
            vie: alea(0.6, 1.1)
          });
        }
      }
    }
    vivre(g, dt) {
      g.age += dt;
      if (g.age < 0) return true;
      const u = g.age / g.vie;
      if (u >= 1) return false;
      if (g.vol) {
        const e = u * u;
        g.x = g.vol.x0 + (g.vol.x1 - g.vol.x0) * e + Math.sin(u * Math.PI) * g.vol.arc;
        g.y = g.vol.y0 + (g.vol.y1 - g.vol.y0) * e;
      } else {
        if (g.forme !== "braise") g.vy += (g.forme === "popcorn" ? 1050 : 620) * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
      }
      g.rot += g.vr * dt;
      this.peindre(g, u);
      return true;
    }
    peindre(g, u) {
      const { c } = this;
      const k = g.taille;
      c.save();
      c.translate(g.x, g.y);
      c.rotate(g.rot);
      c.globalAlpha = u > 0.7 && !g.vol ? (1 - u) / 0.3 : 1;
      c.fillStyle = g.ton;
      c.beginPath();
      if (g.forme === "braise") c.arc(0, 0, k * (1 - u * 0.6), 0, 7);
      else if (g.forme === "ticket") c.roundRect(-k * 0.8, -k * 0.5, k * 1.6, k, 2);
      else if (g.forme === "popcorn") for (const [x, y] of [[-0.45, 0], [0.45, 0.1], [0, -0.5], [0.05, 0.45]]) {
        c.moveTo(x * k + k * 0.55, y * k);
        c.arc(x * k, y * k, k * 0.55, 0, 7);
      }
      else {
        for (let i = 0; i < 8; i++) {
          const r = i % 2 ? k * 0.32 : k * (1 - u * 0.5);
          c.lineTo(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r);
        }
      }
      c.fill();
      c.restore();
    }
    detruire() {
      cancelAnimationFrame(this.raf);
      this.taille.disconnect();
      this.grains = [];
      this.feux = [];
    }
  };

  // node_modules/@capacitor/haptics/dist/esm/index.js
  init_dist();
  init_definitions();
  var Haptics = registerPlugin("Haptics", {
    web: () => Promise.resolve().then(() => (init_web(), web_exports)).then((m) => new m.HapticsWeb())
  });

  // src/native/haptics.ts
  function canVibrate() {
    if (!isNativeCapacitor()) return false;
    if (typeof document !== "undefined" && document.documentElement.classList.contains("reduced-motion")) {
      return false;
    }
    return true;
  }
  function hapticLight() {
    if (!canVibrate()) return;
    void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {
    });
  }
  function hapticMedium() {
    if (!canVibrate()) return;
    void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {
    });
  }
  function hapticHeavy() {
    if (!canVibrate()) return;
    void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {
    });
  }
  function hapticSuccess() {
    if (!canVibrate()) return;
    void Haptics.notification({ type: NotificationType.Success }).catch(() => {
    });
  }
  function hapticWarning() {
    if (!canVibrate()) return;
    void Haptics.notification({ type: NotificationType.Warning }).catch(() => {
    });
  }

  // src/poc/sound.js
  var SoundEngine = class {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this._walkoutBus = null;
      this._backgrounded = false;
    }
    _ensure() {
      if (!this.enabled || this._backgrounded) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended" || this.ctx.state === "interrupted") {
        this.ctx.resume().catch(() => {
        });
      }
      return this.ctx;
    }
    /** Suspend WebAudio cleanly when iOS/Android moves the app to background. */
    suspendForBackground() {
      this._backgrounded = true;
      this.stopWalkoutAudio();
      if (this.ctx && this.ctx.state === "running") {
        this.ctx.suspend().catch(() => {
        });
      }
    }
    /** Resume WebAudio after returning to foreground or recovering from an iOS call interruption. */
    resumeFromBackground() {
      this._backgrounded = false;
      if (!this.enabled || !this.ctx) return;
      if (this.ctx.state === "suspended" || this.ctx.state === "interrupted") {
        this.ctx.resume().catch(() => {
        });
      }
    }
    setEnabled(val) {
      this.enabled = Boolean(val);
    }
    /** Short plastic micro-switch click */
    click(pitch = 1) {
      hapticLight();
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1100 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(220 * pitch, now + 0.032);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.038);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.042);
    }
    /** Une note : la brique des sons du Tape Report. */
    _note(f, { type = "sine", apres = 0, duree = 0.3, volume = 0.1, vers = null, filtre = 6e3, attaque = 6e-3 } = {}) {
      const ctx = this._ensure();
      if (!ctx) return;
      const t = ctx.currentTime + apres;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = filtre;
      osc.type = type;
      osc.frequency.setValueAtTime(f, t);
      if (vers) osc.frequency.exponentialRampToValueAtTime(vers, t + duree);
      gain.gain.setValueAtTime(1e-4, t);
      gain.gain.linearRampToValueAtTime(volume, t + attaque);
      gain.gain.exponentialRampToValueAtTime(6e-4, t + duree);
      osc.connect(lp).connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duree + 0.03);
    }
    /** Un souffle filtré : papier, tambour ou explosion selon la bande. */
    _souffle({ de = 1200, vers = de, q = 1, duree = 0.2, volume = 0.15, apres = 0, monte = false, roulement = 0 } = {}) {
      const ctx = this._ensure();
      if (!ctx) return;
      const t = ctx.currentTime + apres;
      const n = Math.floor(ctx.sampleRate * duree);
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) {
        const u = i / n;
        const enveloppe = monte ? u * u : Math.exp(-u * 5);
        const coups = roulement ? 0.35 + 0.65 * Math.abs(Math.sin(i / ctx.sampleRate * Math.PI * roulement)) : 1;
        d[i] = (Math.random() * 2 - 1) * enveloppe * coups;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = q;
      bp.frequency.setValueAtTime(de, t);
      bp.frequency.exponentialRampToValueAtTime(vers, t + duree);
      const g = ctx.createGain();
      g.gain.value = volume;
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(t);
    }
    /** Gamme pentatonique : la note monte à chaque gain, sans jamais sonner faux. */
    _degre(pas, base = 261.63) {
      const gamme = [0, 2, 4, 7, 9];
      const p = Math.min(pas, 17);
      return base * 2 ** ((gamme[p % 5] + 12 * Math.floor(p / 5)) / 12);
    }
    /** Tape Report : des jetons tombent. Marimba et papier de ticket. */
    scoreJeton(pas = 0) {
      hapticLight();
      const f = this._degre(pas);
      this._note(f, { duree: 0.34, volume: 0.17 });
      this._note(f * 4, { duree: 0.09, volume: 0.05 });
      this._souffle({ de: 4200, duree: 0.05, volume: 0.12 });
    }
    /** Tape Report : le multi monte. Cloche plus brillante, avec sa quinte. */
    scoreMulti(pas = 0) {
      hapticMedium();
      const f = this._degre(pas, 392);
      this._note(f, { type: "triangle", duree: 0.42, volume: 0.15 });
      this._note(f * 1.5, { type: "triangle", duree: 0.42, volume: 0.09, apres: 0.045 });
      this._note(f * 3, { duree: 0.16, volume: 0.04, apres: 0.045 });
    }
    /** Tape Report : roulement avant la réponse d'un pari. */
    scoreSuspense(duree = 0.7) {
      this._souffle({ de: 240, vers: 420, q: 1.2, duree, volume: 0.5, monte: true, roulement: 15 });
    }
    scoreRate() {
      hapticWarning();
      this._note(233, { type: "triangle", duree: 0.2, volume: 0.14, vers: 208, filtre: 1100 });
      this._note(175, { type: "triangle", duree: 0.42, volume: 0.15, vers: 131, apres: 0.15, filtre: 900 });
    }
    /** Tape Report : une note par film du combo, puis l'accord. */
    scoreCombo(films = 3) {
      hapticHeavy();
      const notes = [392, 493.88, 587.33, 783.99, 987.77].slice(0, films);
      notes.forEach((f, i) => this._note(f, { type: "triangle", duree: 0.3, volume: 0.13, apres: i * 0.075 }));
      const fin = films * 0.075 + 0.05;
      for (const f of [392, 587.33, 783.99, 1174.66]) this._note(f, { type: "sawtooth", duree: 0.7, volume: 0.05, apres: fin, filtre: 2600 });
      this._note(98, { duree: 0.4, volume: 0.24, apres: fin, vers: 60 });
    }
    /** Tape Report : la salle retient son souffle avant un ×multi. */
    scoreAspire(duree = 0.7) {
      this._souffle({ de: 300, vers: 3600, q: 0.9, duree, volume: 0.3, monte: true });
      this._note(70, { duree, volume: 0.16, vers: 150, attaque: duree * 0.8 });
    }
    /** Tape Report : ×multi, ou JETONS contre MULTI. */
    scoreImpact() {
      hapticHeavy();
      this._note(130, { duree: 0.75, volume: 0.42, vers: 34 });
      this._souffle({ de: 1800, vers: 260, q: 0.6, duree: 0.5, volume: 0.5 });
      for (const f of [196, 293.66, 392, 587.33, 784]) this._note(f, { type: "sawtooth", duree: 0.95, volume: 0.055, filtre: 2300 });
    }
    /** Tape Report : le compteur défile. `u` va de 0 à 1. */
    scoreTic(u = 0) {
      this._note(420 + u * 900, { type: "square", duree: 0.035, volume: 0.028, filtre: 3200 });
    }
    /** Tape Report : un ami, ou le record, est dépassé. */
    scoreDepasse(pas = 0) {
      hapticMedium();
      this._souffle({ de: 700, vers: 3200, duree: 0.16, volume: 0.22 });
      const f = this._degre(pas + 2, 392);
      this._note(f, { type: "triangle", duree: 0.3, volume: 0.15, apres: 0.03 });
      this._note(f * 2, { type: "triangle", duree: 0.35, volume: 0.09, apres: 0.09 });
    }
    /** Tape Report : le score s'arrête. Fanfare entière si la pellicule brûle. */
    scoreFinal(feu = false) {
      if (feu) hapticSuccess();
      else hapticMedium();
      const suite = feu ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 783.99];
      suite.forEach((f, i) => this._note(f, { type: "triangle", duree: 0.34, volume: 0.15, apres: i * 0.1 }));
      const fin = suite.length * 0.1 + 0.02;
      for (const f of [261.63, 523.25, 659.25, 783.99, 1046.5]) this._note(f, { type: "sawtooth", duree: feu ? 1.6 : 0.8, volume: 0.045, apres: fin, filtre: 2400 });
      if (feu) this._souffle({ de: 5200, vers: 1400, q: 0.5, duree: 1.2, volume: 0.2, apres: fin });
    }
    /** Crisp polycarbonate latch release */
    latchPop() {
      hapticMedium();
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.055), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.01));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(2400, now);
      filter.Q.setValueAtTime(2.2, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.055);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
      const thump = ctx.createOscillator();
      const tGain = ctx.createGain();
      thump.type = "sine";
      thump.frequency.setValueAtTime(240, now);
      thump.frequency.exponentialRampToValueAtTime(75, now + 0.09);
      tGain.gain.setValueAtTime(0.22, now);
      tGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.095);
      thump.connect(tGain).connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.1);
    }
    /** Staggered cassette pop-out chime during booster unboxing */
    tapePop(index = 0, rarityRank = 0) {
      hapticLight();
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const baseFreqs = [330, 392, 440, 523.25, 659.25];
      const freq = baseFreqs[index % baseFreqs.length] * (1 + rarityRank * 0.05);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = rarityRank >= 3 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq * 0.85, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.06);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }
    /** Celebratory chord when booster opens (scaled by best rarity) */
    revealChord(rarityRank = 2, isGodPack = false) {
      if (isGodPack || rarityRank >= 4) {
        hapticHeavy();
      } else {
        hapticMedium();
      }
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = isGodPack ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : rarityRank >= 4 ? [440, 554.37, 659.25, 880] : rarityRank >= 2 ? [392, 493.88, 587.33] : [330, 392, 493.88];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = isGodPack ? "sawtooth" : "triangle";
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(isGodPack ? 2800 : 1900, now + i * 0.05);
        const start = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(1e-3, start);
        gain.gain.linearRampToValueAtTime(0.085, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(8e-4, start + 0.72);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.76);
      });
    }
    /** Rising analog tension hum before a standard booster transmutes into a Gold God Pack */
    godPackCharge() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc2.type = "triangle";
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(330, now + 0.56);
      osc2.frequency.setValueAtTime(220, now);
      osc2.frequency.exponentialRampToValueAtTime(659.25, now + 0.56);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(2600, now + 0.56);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.48);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.6);
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.62);
      osc2.stop(now + 0.62);
    }
    /** Heavy 24K gold vault impact + luminous arpeggio when the God Pack case materializes */
    godPackTransmute() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(145, now);
      sub.frequency.exponentialRampToValueAtTime(44, now + 0.28);
      subGain.gain.setValueAtTime(0.28, now);
      subGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.34);
      sub.connect(subGain).connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.36);
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = i % 2 === 0 ? "triangle" : "sawtooth";
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(3200, now);
        const start = now + i * 0.048;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(1e-3, start);
        gain.gain.linearRampToValueAtTime(0.075, start + 0.022);
        gain.gain.exponentialRampToValueAtTime(8e-4, start + 0.92);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.96);
      });
    }
    /** Jewel-case lid swing open + mechanical stop snap */
    lidOpen() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      this.click(1.25);
      setTimeout(() => this.click(0.82), 260);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.24);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.26);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    }
    /** Jewel-case lid closing snap */
    lidClose() {
      const ctx = this._ensure();
      if (!ctx) return;
      this.latchPop();
    }
    /** Smooth plastic cassette sliding out of / into its Norelco jewel case */
    tapeSlide(out = true) {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(out ? 210 : 420, now);
      osc.frequency.exponentialRampToValueAtTime(out ? 460 : 190, now + 0.16);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    }
    /** Subtle whoosh when the extracted cassette flips 180° to its screen side */
    tapeFlip() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.24);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.26);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    }
    /** 90s CRT tube warm-up high-pitch sweep */
    crtPowerOn() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(2400, now + 0.14);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }
    /** CRT power-off collapse blip */
    crtPowerOff() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1400, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }
    /** Cozy village cinema projector switch click + warm lamp bloom + brief 24fps reel flutter */
    projectorPowerOn() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = "triangle";
      clickOsc.frequency.setValueAtTime(620, now);
      clickOsc.frequency.exponentialRampToValueAtTime(170, now + 0.032);
      clickGain.gain.setValueAtTime(0.11, now);
      clickGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.036);
      clickOsc.connect(clickGain).connect(ctx.destination);
      clickOsc.start(now);
      clickOsc.stop(now + 0.04);
      const lampOsc = ctx.createOscillator();
      const lampGain = ctx.createGain();
      lampOsc.type = "sine";
      lampOsc.frequency.setValueAtTime(185, now + 0.02);
      lampOsc.frequency.exponentialRampToValueAtTime(370, now + 0.24);
      lampGain.gain.setValueAtTime(1e-3, now + 0.02);
      lampGain.gain.linearRampToValueAtTime(0.065, now + 0.1);
      lampGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.34);
      lampOsc.connect(lampGain).connect(ctx.destination);
      lampOsc.start(now + 0.02);
      lampOsc.stop(now + 0.36);
      for (let i = 0; i < 6; i++) {
        const t = now + 0.045 + i * 0.046;
        const tick = ctx.createOscillator();
        const tGain = ctx.createGain();
        tick.type = "triangle";
        tick.frequency.setValueAtTime(420 + i * 28, t);
        tick.frequency.exponentialRampToValueAtTime(190, t + 0.018);
        tGain.gain.setValueAtTime(0.024, t);
        tGain.gain.exponentialRampToValueAtTime(1e-3, t + 0.022);
        tick.connect(tGain).connect(ctx.destination);
        tick.start(t);
        tick.stop(t + 0.025);
      }
    }
    /** Cozy village cinema projector switch-off click + gentle reel spin-down */
    projectorPowerOff() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = "triangle";
      clickOsc.frequency.setValueAtTime(460, now);
      clickOsc.frequency.exponentialRampToValueAtTime(120, now + 0.04);
      clickGain.gain.setValueAtTime(0.095, now);
      clickGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.045);
      clickOsc.connect(clickGain).connect(ctx.destination);
      clickOsc.start(now);
      clickOsc.stop(now + 0.05);
      const spinOsc = ctx.createOscillator();
      const spinGain = ctx.createGain();
      spinOsc.type = "sine";
      spinOsc.frequency.setValueAtTime(320, now + 0.02);
      spinOsc.frequency.exponentialRampToValueAtTime(92, now + 0.22);
      spinGain.gain.setValueAtTime(0.055, now + 0.02);
      spinGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.24);
      spinOsc.connect(spinGain).connect(ctx.destination);
      spinOsc.start(now + 0.02);
      spinOsc.stop(now + 0.25);
    }
    /** Shards reward arpeggio */
    shardsGain() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      [587.33, 880, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const t = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.09, t);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.18);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.2);
      });
    }
    /** Cassette motor over-torque whine + plastic shell strain creak before reel rip */
    recycleStrain() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.34);
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(650, now);
      filter.frequency.exponentialRampToValueAtTime(2200, now + 0.34);
      filter.Q.setValueAtTime(3.2, now);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.36);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
      [0.08, 0.16, 0.23, 0.29].forEach((offset, i) => {
        const c = ctx.createOscillator();
        const cg = ctx.createGain();
        c.type = "triangle";
        c.frequency.setValueAtTime(950 + i * 180, now + offset);
        c.frequency.exponentialRampToValueAtTime(260, now + offset + 0.025);
        cg.gain.setValueAtTime(0.08, now + offset);
        cg.gain.exponentialRampToValueAtTime(1e-3, now + offset + 0.03);
        c.connect(cg).connect(ctx.destination);
        c.start(now + offset);
        c.stop(now + offset + 0.035);
      });
    }
    /** Visceral plastic shell crack + magnetic tape ribbon ripping & unspooling out */
    reelTear() {
      hapticMedium();
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const thump = ctx.createOscillator();
      const tGain = ctx.createGain();
      thump.type = "sine";
      thump.frequency.setValueAtTime(210, now);
      thump.frequency.exponentialRampToValueAtTime(52, now + 0.13);
      tGain.gain.setValueAtTime(0.26, now);
      tGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.14);
      thump.connect(tGain).connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.15);
      const len = Math.floor(ctx.sampleRate * 0.42);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate;
        const flutter = 0.65 + 0.35 * Math.sin(t * 95);
        const env = t < 0.03 ? t / 0.03 : Math.exp(-(t - 0.03) * 6.5);
        data[i] = (Math.random() * 2 - 1) * env * flutter;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(3400, now + 0.14);
      filter.frequency.exponentialRampToValueAtTime(880, now + 0.4);
      filter.Q.setValueAtTime(2.6, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.24, now);
      nGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.42);
      noise.connect(filter).connect(nGain).connect(ctx.destination);
      noise.start(now);
    }
    /** Crisp magnetic tape snap + crystalline spool-shard fracture */
    tapeSnap(rarityRank = 1) {
      hapticMedium();
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.06);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 8e-3));
      }
      const snap = ctx.createBufferSource();
      snap.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(1800, now);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.24, now);
      sGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.06);
      snap.connect(hp).connect(sGain).connect(ctx.destination);
      snap.start(now);
      const base = 740 * (1 + rarityRank * 0.05);
      [base, base * 1.25, base * 1.5, base * 2].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        const t = now + i * 0.018;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.065, t);
        gain.gain.exponentialRampToValueAtTime(8e-4, t + 0.28);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }
    /** Rapid magnetic harvest plinks as 3D spool shards fly into the Shards counter */
    shardHarvest(rarityRank = 1) {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const scale = [587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
      const count = Math.min(scale.length, 4 + Math.min(3, Math.floor(rarityRank / 2)));
      for (let i = 0; i < count; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const t = now + i * 0.048;
        osc.frequency.setValueAtTime(scale[i], t);
        osc.frequency.exponentialRampToValueAtTime(scale[i] * 1.08, t + 0.09);
        gain.gain.setValueAtTime(0.085, t);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.18);
      }
    }
    /** Silky vinyl peel & air swoop as a collector sticker flies in toward the jewel case */
    stickerWhoosh(rarityRank = 0) {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const dur = 0.16 + Math.min(4, rarityRank) * 0.025;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const u = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(750 + rarityRank * 160, now);
      bp.frequency.exponentialRampToValueAtTime(2600 + rarityRank * 280, now + dur);
      bp.Q.setValueAtTime(1.9, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.08 + rarityRank * 0.01, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      noise.connect(bp).connect(gain).connect(ctx.destination);
      noise.start(now);
    }
    /**
     * Tactile vinyl sticker SLAP on polycarbonate jewel case + rarity-scaled shimmer/fanfare:
     *  0 Common    -> crisp tactile vinyl thwack
     *  1 Uncommon  -> crisp slap + bright emerald ping
     *  2 Rare      -> punchy slap + 2-note metallic shimmer
     *  3 Epic      -> deep slap + violet triad chord
     *  4 Legendary -> heavy stamp + 24K gold arpeggio
     *  5 Mythic    -> sub-bass impact + prismatic 5-note sparkle fanfare
     */
    stickerSlap(rarityRank = 0) {
      if (rarityRank >= 4) {
        hapticHeavy();
      } else {
        hapticMedium();
      }
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const slapLen = Math.floor(ctx.sampleRate * 0.048);
      const slapBuf = ctx.createBuffer(1, slapLen, ctx.sampleRate);
      const slapData = slapBuf.getChannelData(0);
      for (let i = 0; i < slapLen; i++) {
        slapData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 9e-3));
      }
      const slapSrc = ctx.createBufferSource();
      slapSrc.buffer = slapBuf;
      const slapFilter = ctx.createBiquadFilter();
      slapFilter.type = "bandpass";
      slapFilter.frequency.setValueAtTime(1900, now);
      slapFilter.Q.setValueAtTime(1.5, now);
      const slapGain = ctx.createGain();
      slapGain.gain.setValueAtTime(0.24 + Math.min(5, rarityRank) * 0.03, now);
      slapGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.048);
      slapSrc.connect(slapFilter).connect(slapGain).connect(ctx.destination);
      slapSrc.start(now);
      const thump = ctx.createOscillator();
      const tGain = ctx.createGain();
      thump.type = "sine";
      thump.frequency.setValueAtTime(220 - rarityRank * 14, now);
      thump.frequency.exponentialRampToValueAtTime(Math.max(46, 84 - rarityRank * 8), now + 0.1 + rarityRank * 0.015);
      tGain.gain.setValueAtTime(0.18 + rarityRank * 0.025, now);
      tGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.12 + rarityRank * 0.02);
      thump.connect(tGain).connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.14 + rarityRank * 0.02);
      const chords = [
        [],
        // Common: pure tactile slap
        [659.25],
        // Uncommon: clean ping
        [587.33, 880],
        // Rare: bright fifth
        [523.25, 659.25, 987.77, 1318.5],
        // Epic: shimmering violet 4-note bloom
        [523.25, 659.25, 783.99, 1046.5, 1567.98],
        // Legendary: 24K gold fanfare + octave sparkle
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093]
        // Mythic: prismatic showstopper
      ];
      const notes = chords[Math.min(chords.length - 1, Math.max(0, rarityRank))];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = rarityRank >= 4 ? "triangle" : "sine";
        const start = now + 0.018 + i * (rarityRank >= 4 ? 0.04 : 0.032);
        const decay = 0.26 + rarityRank * 0.09;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(1e-3, start);
        gain.gain.linearRampToValueAtTime(0.085 + rarityRank * 8e-3, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(8e-4, start + decay);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + decay + 0.02);
      });
      if (rarityRank >= 4) {
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = "sine";
        sub.frequency.setValueAtTime(rarityRank >= 5 ? 92 : 82, now);
        sub.frequency.exponentialRampToValueAtTime(34, now + 0.28);
        subGain.gain.setValueAtTime(rarityRank >= 5 ? 0.26 : 0.2, now);
        subGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.32);
        sub.connect(subGain).connect(ctx.destination);
        sub.start(now);
        sub.stop(now + 0.34);
      }
    }
    /**
     * Stage 1 (Bare Cassette Reveal): tactile shell pop + reel whirr + 7-tier rarity chime (Common -> Iconic).
     */
    cassetteReveal(rarityRank = 0) {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const rk = Math.min(6, Math.max(0, rarityRank));
      const thump = ctx.createOscillator();
      const tGain = ctx.createGain();
      thump.type = "sine";
      thump.frequency.setValueAtTime(200 + rk * 12, now);
      thump.frequency.exponentialRampToValueAtTime(Math.max(54, 92 - rk * 5), now + 0.09 + rk * 0.015);
      tGain.gain.setValueAtTime(0.14 + rk * 0.018, now);
      tGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.11 + rk * 0.018);
      thump.connect(tGain).connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.13 + rk * 0.02);
      if (rk >= 2) {
        const whirr = ctx.createOscillator();
        const wFilter = ctx.createBiquadFilter();
        const wGain = ctx.createGain();
        whirr.type = "triangle";
        whirr.frequency.setValueAtTime(260, now);
        whirr.frequency.exponentialRampToValueAtTime(620 + rk * 120, now + 0.16 + rk * 0.02);
        wFilter.type = "bandpass";
        wFilter.frequency.setValueAtTime(900 + rk * 180, now);
        wFilter.Q.setValueAtTime(2.4, now);
        wGain.gain.setValueAtTime(1e-3, now);
        wGain.gain.linearRampToValueAtTime(0.045 + rk * 6e-3, now + 0.04);
        wGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.2 + rk * 0.02);
        whirr.connect(wFilter).connect(wGain).connect(ctx.destination);
        whirr.start(now);
        whirr.stop(now + 0.24 + rk * 0.02);
      }
      const chords = [
        [330],
        // 0 Common: clean plastic blip
        [392, 493.88],
        // 1 Uncommon: bright emerald interval
        [392, 523.25, 659.25],
        // 2 Rare: crisp cobalt triad
        [440, 554.37, 659.25, 880],
        // 3 Epic: shimmering violet 4-note
        [440, 554.37, 659.25, 880, 1108.73],
        // 4 Legendary: 24K golden arpeggio
        [523.25, 659.25, 783.99, 987.77, 1318.5],
        // 5 Mythic: crimson overdrive fanfare
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
        // 6 Iconic: luminous pearl harmonic bloom
      ];
      const notes = chords[rk];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = rk >= 5 ? "sawtooth" : rk >= 3 ? "triangle" : "sine";
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(1600 + rk * 320, now);
        const start = now + 0.02 + i * (rk >= 4 ? 0.052 : 0.038);
        const decay = 0.22 + rk * 0.095;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(1e-3, start);
        gain.gain.linearRampToValueAtTime(rk >= 5 ? 0.072 : 0.082, start + 0.018);
        gain.gain.exponentialRampToValueAtTime(8e-4, start + decay);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + decay + 0.03);
      });
    }
    /**
     * Stage 2a (Jewel Case Approach): polycarbonate glide whoosh tailored to the case finish!
     */
    caseApproach(caseRank = 0, holoId = "none") {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const rk = Math.min(5, Math.max(0, caseRank));
      const dur = 0.18 + rk * 0.045;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const u = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(520 + rk * 120, now);
      bp.frequency.exponentialRampToValueAtTime(1950 + rk * 340, now + dur);
      bp.Q.setValueAtTime(1.8 + rk * 0.3, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.065 + rk * 0.014, now);
      nGain.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      noise.connect(bp).connect(nGain).connect(ctx.destination);
      noise.start(now);
      if (holoId === "glitch") {
        [0.02, 0.09, 0.16, 0.22].forEach((off, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "square";
          osc.frequency.setValueAtTime(idx % 2 === 0 ? 1480 : 620, now + off);
          osc.frequency.setValueAtTime(idx % 2 === 0 ? 2240 : 940, now + off + 0.022);
          g.gain.setValueAtTime(0.045, now + off);
          g.gain.exponentialRampToValueAtTime(1e-3, now + off + 0.045);
          osc.connect(g).connect(ctx.destination);
          osc.start(now + off);
          osc.stop(now + off + 0.05);
        });
      } else if (rk >= 1) {
        const shimmer = ctx.createOscillator();
        const sGain = ctx.createGain();
        shimmer.type = rk >= 4 ? "triangle" : "sine";
        const startF = holoId === "halloween" ? 220 : 480 + rk * 95;
        const endF = holoId === "halloween" ? 440 : 980 + rk * 220;
        shimmer.frequency.setValueAtTime(startF, now);
        shimmer.frequency.exponentialRampToValueAtTime(endF, now + dur);
        sGain.gain.setValueAtTime(1e-3, now);
        sGain.gain.linearRampToValueAtTime(0.055 + rk * 8e-3, now + dur * 0.45);
        sGain.gain.exponentialRampToValueAtTime(1e-3, now + dur + 0.05);
        shimmer.connect(sGain).connect(ctx.destination);
        shimmer.start(now);
        shimmer.stop(now + dur + 0.06);
      }
    }
    /**
     * Stage 2b (Jewel Case Lid Slam-Close): authentic Norelco plastic clack + case-finish payoff!
     *  0 Standard  -> crisp polycarbonate jewel-case snap
     *  1 Foil      -> metallic snap + silver chrome ping
     *  2 Prisma    -> crisp snap + prismatic iridescent triad
     *  3 Event     -> weighty snap + thematic shimmer chord (Halloween / Winter)
     *  4 Gold 24K  -> heavy solid-gold vault slam + radiant golden arpeggio
     *  5 Glitch    -> sub-bass digital lock-in + cybernetic chromatic fanfare
     */
    caseClose(caseRank = 0, holoId = "none") {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const rk = Math.min(5, Math.max(0, caseRank));
      const clackLen = Math.floor(ctx.sampleRate * 0.055);
      const clackBuf = ctx.createBuffer(1, clackLen, ctx.sampleRate);
      const clackData = clackBuf.getChannelData(0);
      for (let i = 0; i < clackLen; i++) {
        clackData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 9e-3));
      }
      const clackSrc = ctx.createBufferSource();
      clackSrc.buffer = clackBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2200 + rk * 180, now);
      bp.Q.setValueAtTime(2, now);
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.26 + rk * 0.025, now);
      cGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.055);
      clackSrc.connect(bp).connect(cGain).connect(ctx.destination);
      clackSrc.start(now);
      const body = ctx.createOscillator();
      const bGain = ctx.createGain();
      body.type = "sine";
      body.frequency.setValueAtTime(240 - rk * 14, now);
      body.frequency.exponentialRampToValueAtTime(Math.max(42, 82 - rk * 8), now + 0.1 + rk * 0.022);
      bGain.gain.setValueAtTime(0.2 + rk * 0.028, now);
      bGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.12 + rk * 0.028);
      body.connect(bGain).connect(ctx.destination);
      body.start(now);
      body.stop(now + 0.15 + rk * 0.03);
      if (rk === 0) return;
      const finishChords = {
        1: [880, 1174.66],
        // Foil: bright silver ping
        2: [587.33, 739.99, 880, 1174.66],
        // Prisma / Neon: crystalline shimmer
        3: holoId === "halloween" ? [329.63, 392, 493.88, 622.25] : [659.25, 880, 1046.5, 1318.5],
        // Winter: icy crystal chime
        4: [440, 554.37, 659.25, 880, 1108.73, 1318.5],
        // Gold 24K: triumphant vault fanfare
        5: [523.25, 783.99, 1046.5, 1244.51, 1567.98, 2093]
        // Glitch 1-of-1: cyber hyper-arpeggio
      };
      const notes = finishChords[rk] || finishChords[1];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = holoId === "glitch" ? i % 2 === 0 ? "sawtooth" : "square" : rk >= 4 ? "triangle" : "sine";
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(holoId === "glitch" ? 3200 : 2400, now);
        const start = now + 0.016 + i * (holoId === "glitch" ? 0.034 : 0.044);
        const decay = 0.26 + rk * 0.105;
        osc.frequency.setValueAtTime(freq, start);
        if (holoId === "glitch") {
          osc.frequency.exponentialRampToValueAtTime(freq * 1.04, start + 0.06);
        }
        gain.gain.setValueAtTime(1e-3, start);
        gain.gain.linearRampToValueAtTime(holoId === "glitch" ? 0.07 : rk >= 4 ? 0.088 : 0.078, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(8e-4, start + decay);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + decay + 0.025);
      });
      if (rk >= 4) {
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = "sine";
        sub.frequency.setValueAtTime(rk >= 5 ? 96 : 86, now);
        sub.frequency.exponentialRampToValueAtTime(32, now + 0.34);
        subGain.gain.setValueAtTime(rk >= 5 ? 0.28 : 0.22, now);
        subGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.38);
        sub.connect(subGain).connect(ctx.destination);
        sub.start(now);
        sub.stop(now + 0.4);
        const sparkleFreqs = rk >= 5 ? [2093, 2637.02, 3135.96] : [1760, 2217.46, 2637.02];
        sparkleFreqs.forEach((sf, idx) => {
          const sOsc = ctx.createOscillator();
          const sGain = ctx.createGain();
          sOsc.type = "sine";
          const st = now + 0.14 + idx * 0.045;
          sOsc.frequency.setValueAtTime(sf, st);
          sGain.gain.setValueAtTime(1e-3, st);
          sGain.gain.linearRampToValueAtTime(0.048, st + 0.012);
          sGain.gain.exponentialRampToValueAtTime(8e-4, st + 0.42);
          sOsc.connect(sGain).connect(ctx.destination);
          sOsc.start(st);
          sOsc.stop(st + 0.45);
        });
      }
    }
    _getWalkoutBus() {
      const ctx = this._ensure();
      if (!ctx) return null;
      if (!this._walkoutBus) {
        const bus = ctx.createGain();
        bus.gain.setValueAtTime(1, ctx.currentTime);
        bus.connect(ctx.destination);
        this._walkoutBus = bus;
      }
      return { ctx, bus: this._walkoutBus };
    }
    /** Cleanly fades out and disconnects any running Walkout audio (riser, braams, crowd roar) on Skip */
    stopWalkoutAudio() {
      if (!this.ctx || !this._walkoutBus) return;
      const bus = this._walkoutBus;
      this._walkoutBus = null;
      const now = this.ctx.currentTime;
      try {
        bus.gain.cancelScheduledValues(now);
        bus.gain.setValueAtTime(Math.max(1e-3, bus.gain.value), now);
        bus.gain.exponentialRampToValueAtTime(1e-4, now + 0.06);
        setTimeout(() => {
          try {
            bus.disconnect();
          } catch {
          }
        }, 90);
      } catch {
      }
    }
    /** Beat 0: Sudden analog tape-stop pitch plunge + room blackout sub-thump */
    walkoutBlackout(rarityRank = 4, isGodPack = false) {
      hapticHeavy();
      this.stopWalkoutAudio();
      const out = this._getWalkoutBus();
      if (!out) return;
      const { ctx, bus } = out;
      const now = ctx.currentTime;
      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = "square";
      clickOsc.frequency.setValueAtTime(920, now);
      clickOsc.frequency.exponentialRampToValueAtTime(110, now + 0.028);
      clickGain.gain.setValueAtTime(0.11, now);
      clickGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.032);
      clickOsc.connect(clickGain).connect(bus);
      clickOsc.start(now);
      clickOsc.stop(now + 0.038);
      const tapeOsc = ctx.createOscillator();
      const tapeFilter = ctx.createBiquadFilter();
      const tapeGain = ctx.createGain();
      tapeOsc.type = "sawtooth";
      tapeOsc.frequency.setValueAtTime(isGodPack ? 520 : 440, now);
      tapeOsc.frequency.exponentialRampToValueAtTime(36, now + 0.36);
      tapeFilter.type = "lowpass";
      tapeFilter.frequency.setValueAtTime(1600, now);
      tapeFilter.frequency.exponentialRampToValueAtTime(140, now + 0.36);
      tapeGain.gain.setValueAtTime(0.09, now);
      tapeGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.38);
      tapeOsc.connect(tapeFilter).connect(tapeGain).connect(bus);
      tapeOsc.start(now);
      tapeOsc.stop(now + 0.4);
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(118 + (rarityRank - 4) * 10, now + 0.02);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.48);
      subGain.gain.setValueAtTime(1e-3, now);
      subGain.gain.linearRampToValueAtTime(0.28, now + 0.03);
      subGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.52);
      sub.connect(subGain).connect(bus);
      sub.start(now);
      sub.stop(now + 0.55);
    }
    /**
     * FUT-style progressive clue lock impacts:
     *  step 1 -> Tier Flare & 3D Silhouette Braam
     *  step 2 -> Archetype Laser Wipe & Harmonic Fifth
     *  step 3 -> Creator & High-RPM Reel Lock
     */
    walkoutClueHit(step = 1, rarityRank = 4, isGodPack = false) {
      hapticMedium();
      const out = this._getWalkoutBus();
      if (!out) return;
      const { ctx, bus } = out;
      const now = ctx.currentTime;
      const rk = Math.min(6, Math.max(4, rarityRank));
      if (step === 1) {
        const rootFreq = rk === 6 ? 146.83 : rk === 5 ? 130.81 : 110;
        [-0.4, 0.4, 12].forEach((detune, idx) => {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = idx === 2 ? "triangle" : "sawtooth";
          osc.frequency.setValueAtTime(idx === 2 ? rootFreq * 2 : rootFreq, now);
          osc.detune.setValueAtTime(detune * 12, now);
          filter.type = "lowpass";
          filter.frequency.setValueAtTime(260, now);
          filter.frequency.exponentialRampToValueAtTime(isGodPack || rk === 6 ? 2400 : 1650, now + 0.18);
          filter.frequency.exponentialRampToValueAtTime(480, now + 0.85);
          gain.gain.setValueAtTime(1e-3, now);
          gain.gain.linearRampToValueAtTime(idx === 2 ? 0.08 : 0.095, now + 0.05);
          gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.9);
          osc.connect(filter).connect(gain).connect(bus);
          osc.start(now);
          osc.stop(now + 0.94);
        });
        return;
      }
      if (step === 2) {
        const sweepLen = Math.floor(ctx.sampleRate * 0.24);
        const buf = ctx.createBuffer(1, sweepLen, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < sweepLen; i++) {
          const u = i / sweepLen;
          d[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(900, now);
        bp.frequency.exponentialRampToValueAtTime(3400, now + 0.24);
        bp.Q.setValueAtTime(3.2, now);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.12, now);
        nGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.24);
        src.connect(bp).connect(nGain).connect(bus);
        src.start(now);
        const base = rk === 6 ? 587.33 : rk === 5 ? 523.25 : 440;
        [base, base * 1.5].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "triangle";
          const t = now + i * 0.045;
          osc.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(1e-3, t);
          g.gain.linearRampToValueAtTime(0.09, t + 0.015);
          g.gain.exponentialRampToValueAtTime(8e-4, t + 0.42);
          osc.connect(g).connect(bus);
          osc.start(t);
          osc.stop(t + 0.45);
        });
        return;
      }
      const whirr = ctx.createOscillator();
      const wf = ctx.createBiquadFilter();
      const wg = ctx.createGain();
      whirr.type = "sawtooth";
      whirr.frequency.setValueAtTime(220, now);
      whirr.frequency.exponentialRampToValueAtTime(880 + (rk - 4) * 140, now + 0.28);
      wf.type = "bandpass";
      wf.frequency.setValueAtTime(1200, now);
      wf.Q.setValueAtTime(2.6, now);
      wg.gain.setValueAtTime(1e-3, now);
      wg.gain.linearRampToValueAtTime(0.065, now + 0.04);
      wg.gain.exponentialRampToValueAtTime(1e-3, now + 0.32);
      whirr.connect(wf).connect(wg).connect(bus);
      whirr.start(now);
      whirr.stop(now + 0.35);
      const hi = rk === 6 ? 880 : rk === 5 ? 783.99 : 659.25;
      [hi * 0.75, hi, hi * 1.25].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        const t = now + i * 0.038;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(1e-3, t);
        g.gain.linearRampToValueAtTime(0.085, t + 0.014);
        g.gain.exponentialRampToValueAtTime(8e-4, t + 0.38);
        osc.connect(g).connect(bus);
        osc.start(t);
        osc.stop(t + 0.42);
      });
    }
    /** Tension riser leading into a crisp 100ms breath-of-silence right before the Walkout Climax! */
    walkoutRiser(durationSec = 1, rarityRank = 4) {
      const out = this._getWalkoutBus();
      if (!out || durationSec <= 0.15) return;
      const { ctx, bus } = out;
      const now = ctx.currentTime;
      const activeDur = Math.max(0.12, durationSec - 0.1);
      const rk = Math.min(6, Math.max(4, rarityRank));
      [1, 1.5].forEach((mult, idx) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(130 * mult, now);
        osc.frequency.exponentialRampToValueAtTime((520 + (rk - 4) * 140) * mult, now + activeDur);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(380, now);
        filter.frequency.exponentialRampToValueAtTime(3400, now + activeDur);
        gain.gain.setValueAtTime(1e-3, now);
        gain.gain.exponentialRampToValueAtTime(0.085 + (rk - 4) * 0.015, now + activeDur * 0.92);
        gain.gain.exponentialRampToValueAtTime(5e-4, now + activeDur + 0.03);
        osc.connect(filter).connect(gain).connect(bus);
        osc.start(now);
        osc.stop(now + activeDur + 0.05);
      });
    }
    /**
     * Beat 4 Climax Drop:
     *  - Sub-bass stadium impact + triumphant rarity anthem chord
     *  - Synthesized arena crowd roar for Iconic (Manifeste §6.2: "son de foule") & God Pack!
     */
    walkoutClimax(rarityRank = 4, isGodPack = false) {
      hapticSuccess();
      const out = this._getWalkoutBus();
      if (!out) return;
      const { ctx, bus } = out;
      const now = ctx.currentTime;
      const rk = Math.min(6, Math.max(4, rarityRank));
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(155, now);
      sub.frequency.exponentialRampToValueAtTime(38, now + 0.45);
      subGain.gain.setValueAtTime(0.32, now);
      subGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.62);
      sub.connect(subGain).connect(bus);
      sub.start(now);
      sub.stop(now + 0.66);
      const chords = {
        4: [220, 440, 554.37, 659.25, 880, 1108.73],
        // Legendary: A Major 24K Gold
        5: [261.63, 523.25, 659.25, 783.99, 987.77, 1318.5, 1567.98],
        // Mythic: C Maj7 Prismatic
        6: [293.66, 440, 587.33, 739.99, 880, 1174.66, 1479.98, 1760]
        // Iconic: D Major Celestial Anthem
      };
      const notes = chords[rk] || chords[4];
      const sustain = rk === 6 || isGodPack ? 1.85 : rk === 5 ? 1.35 : 1.05;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = i < 2 ? "sawtooth" : i % 2 === 0 ? "triangle" : "sawtooth";
        osc.detune.setValueAtTime((i % 2 === 0 ? 1 : -1) * 5, now);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(rk === 6 || isGodPack ? 3800 : 2900, now);
        filter.frequency.exponentialRampToValueAtTime(950, now + sustain);
        const start = now + i * 0.028;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(1e-3, start);
        gain.gain.linearRampToValueAtTime(i === 0 ? 0.09 : 0.068, start + 0.024);
        gain.gain.exponentialRampToValueAtTime(8e-4, start + sustain);
        osc.connect(filter).connect(gain).connect(bus);
        osc.start(start);
        osc.stop(start + sustain + 0.04);
      });
      if (rk >= 6 || isGodPack) {
        const crowdDur = isGodPack && rk >= 6 ? 3.2 : 2.3;
        const len = Math.floor(ctx.sampleRate * crowdDur);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let pink = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          pink = 0.92 * pink + 0.08 * white;
          const u = i / len;
          const env = u < 0.14 ? Math.pow(u / 0.14, 0.7) : Math.pow(1 - (u - 0.14) / 0.86, 1.35);
          const murmur = 0.82 + 0.18 * Math.sin(i * 17e-4) * Math.cos(i * 9e-4);
          data[i] = (pink * 2.2 + white * 0.22) * env * murmur;
        }
        [
          { freq: 520, q: 1.1, vol: 0.16 },
          { freq: 1380, q: 1.6, vol: 0.11 }
        ].forEach(({ freq, q, vol }) => {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const bp = ctx.createBiquadFilter();
          bp.type = "bandpass";
          bp.frequency.setValueAtTime(freq, now);
          bp.frequency.linearRampToValueAtTime(freq * 1.12, now + 0.45);
          bp.Q.setValueAtTime(q, now);
          const g = ctx.createGain();
          g.gain.setValueAtTime(vol, now);
          src.connect(bp).connect(g).connect(bus);
          src.start(now);
        });
      }
    }
    // ===========================================================================
    // TAPE REPORT AUDIO — RE-RECORD & ERASED (MANIFESTE §19.6)
    // ===========================================================================
    /** RE-RECORD Step 1: Tactile mechanical REC key press */
    recClick() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * 0.04);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 6e-3));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1650, now);
      bp.Q.setValueAtTime(2.2, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + 0.04);
      noise.connect(bp).connect(ng).connect(ctx.destination);
      noise.start(now);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(130, now + 0.055);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.06);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }
    /** RE-RECORD Step 2: Rewind/record-head sweep across cassette shell (one per level gained) */
    reRecordPass(passIndex = 0, targetRank = 1) {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const dur = 0.68;
      const pitchLift = 1 + Math.min(5, passIndex) * 0.12 + Math.min(6, targetRank) * 0.05;
      const motor = ctx.createOscillator();
      const mf = ctx.createBiquadFilter();
      const mg = ctx.createGain();
      motor.type = "sawtooth";
      motor.frequency.setValueAtTime(190 * pitchLift, now);
      motor.frequency.exponentialRampToValueAtTime(640 * pitchLift, now + dur * 0.85);
      motor.frequency.exponentialRampToValueAtTime(310 * pitchLift, now + dur);
      mf.type = "bandpass";
      mf.frequency.setValueAtTime(750 * pitchLift, now);
      mf.frequency.exponentialRampToValueAtTime(2300 * pitchLift, now + dur * 0.85);
      mf.Q.setValueAtTime(2.6, now);
      mg.gain.setValueAtTime(1e-3, now);
      mg.gain.linearRampToValueAtTime(0.075, now + 0.08);
      mg.gain.setValueAtTime(0.07, now + dur * 0.78);
      mg.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      motor.connect(mf).connect(mg).connect(ctx.destination);
      motor.start(now);
      motor.stop(now + dur + 0.03);
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const u = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI);
      }
      const hiss = ctx.createBufferSource();
      hiss.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.setValueAtTime(1400, now);
      hp.frequency.exponentialRampToValueAtTime(3600, now + dur);
      hp.Q.setValueAtTime(1.5, now);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.06, now);
      hg.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      hiss.connect(hp).connect(hg).connect(ctx.destination);
      hiss.start(now);
    }
    /** Heavy rubber/archival stamp impact on the jewel case ('upgraded' | 'erased') */
    stampSlap(kind = "upgraded") {
      if (kind === "erased") {
        hapticWarning();
      } else {
        hapticHeavy();
      }
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const isErased = kind === "erased";
      const len = Math.floor(ctx.sampleRate * 0.065);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * (isErased ? 0.012 : 9e-3)));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(isErased ? 1150 : 1750, now);
      bp.Q.setValueAtTime(1.4, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(isErased ? 0.3 : 0.25, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + 0.065);
      src.connect(bp).connect(ng).connect(ctx.destination);
      src.start(now);
      const thump = ctx.createOscillator();
      const tg = ctx.createGain();
      thump.type = "sine";
      thump.frequency.setValueAtTime(isErased ? 165 : 210, now);
      thump.frequency.exponentialRampToValueAtTime(isErased ? 42 : 68, now + (isErased ? 0.16 : 0.12));
      tg.gain.setValueAtTime(isErased ? 0.3 : 0.22, now);
      tg.gain.exponentialRampToValueAtTime(1e-3, now + (isErased ? 0.18 : 0.13));
      thump.connect(tg).connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.2);
      if (!isErased) {
        [587.33, 880].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "triangle";
          const st = now + 0.015 + i * 0.035;
          osc.frequency.setValueAtTime(freq, st);
          g.gain.setValueAtTime(1e-3, st);
          g.gain.linearRampToValueAtTime(0.07, st + 0.012);
          g.gain.exponentialRampToValueAtTime(8e-4, st + 0.28);
          osc.connect(g).connect(ctx.destination);
          osc.start(st);
          osc.stop(st + 0.3);
        });
      }
    }
    /** ERASED Step 1: Camcorder static snow burst cutting abruptly to blue-screen silence */
    tapeStaticSnow(durationSec = 0.56) {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const dur = Math.max(0.15, durationSec);
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const u = i / len;
        const crackle = Math.random() < 0.012 ? 1.8 : 1;
        const env = u < 0.06 ? u / 0.06 : u > 0.92 ? (1 - u) / 0.08 : 1;
        d[i] = (Math.random() * 2 - 1) * crackle * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2400, now);
      bp.Q.setValueAtTime(0.75, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, now);
      g.gain.setValueAtTime(0.1, now + dur * 0.88);
      g.gain.exponentialRampToValueAtTime(5e-4, now + dur);
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(now);
      const cutOsc = ctx.createOscillator();
      const cutGain = ctx.createGain();
      cutOsc.type = "sine";
      cutOsc.frequency.setValueAtTime(1180, now + dur - 0.03);
      cutOsc.frequency.exponentialRampToValueAtTime(180, now + dur + 0.03);
      cutGain.gain.setValueAtTime(0.06, now + dur - 0.03);
      cutGain.gain.exponentialRampToValueAtTime(8e-4, now + dur + 0.04);
      cutOsc.connect(cutGain).connect(ctx.destination);
      cutOsc.start(now + dur - 0.03);
      cutOsc.stop(now + dur + 0.05);
    }
    /** ERASED Step 2a: Reel screech brake to a dead halt */
    tapeScreechStop() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(135, now + 0.28);
      f.type = "bandpass";
      f.frequency.setValueAtTime(1600, now);
      f.frequency.exponentialRampToValueAtTime(420, now + 0.28);
      f.Q.setValueAtTime(5.2, now);
      g.gain.setValueAtTime(1e-3, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.025);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.3);
      osc.connect(f).connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
      const clunk = ctx.createOscillator();
      const cg = ctx.createGain();
      clunk.type = "sine";
      clunk.frequency.setValueAtTime(150, now + 0.22);
      clunk.frequency.exponentialRampToValueAtTime(52, now + 0.3);
      cg.gain.setValueAtTime(0.14, now + 0.22);
      cg.gain.exponentialRampToValueAtTime(1e-3, now + 0.31);
      clunk.connect(cg).connect(ctx.destination);
      clunk.start(now + 0.22);
      clunk.stop(now + 0.33);
    }
    /** ERASED Step 2b: Back-and-forth rubber eraser rubbing on archival paper */
    eraserRub(strokes = 4) {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      for (let s = 0; s < strokes; s++) {
        const start = now + s * 0.19;
        const dur = 0.14;
        const len = Math.floor(ctx.sampleRate * dur);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const u = i / len;
          d[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(s % 2 === 0 ? 1150 : 1480, start);
        bp.frequency.linearRampToValueAtTime(s % 2 === 0 ? 1520 : 980, start + dur);
        bp.Q.setValueAtTime(2.4, start);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.085, start);
        g.gain.exponentialRampToValueAtTime(1e-3, start + dur);
        src.connect(bp).connect(g).connect(ctx.destination);
        src.start(start);
      }
    }
    /** ERASED Step 3: Dry mechanical REC -> SAVE write-protect slider click */
    writeProtectClick() {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      [
        { off: 0, freq: 2100, vol: 0.14, decay: 0.018 },
        { off: 0.036, freq: 3100, vol: 0.26, decay: 0.032 }
      ].forEach(({ off, freq, vol, decay }) => {
        const len = Math.floor(ctx.sampleRate * decay);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * (decay * 0.22)));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(freq, now + off);
        bp.Q.setValueAtTime(3, now + off);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, now + off);
        g.gain.exponentialRampToValueAtTime(1e-3, now + off + decay);
        src.connect(bp).connect(g).connect(ctx.destination);
        src.start(now + off);
      });
    }
  };
  var sound = new SoundEngine();

  // src/api/demoTapeReport.json
  var demoTapeReport_default = {
    report: {
      published: true,
      status: "published",
      week_key: "2026-W51",
      week_start_date: "2026-12-16",
      published_at: "2026-12-23T14:00:00+00:00",
      metric_used: "entrees",
      config_version: "v1",
      recalc_count: 0,
      last_recalc_at: null,
      played: true,
      lineup_score: {
        lineup_id: "demo-w51",
        is_auto_renewed: false,
        metric_used: "entrees",
        config_version: "v1",
        total_chips: 1922,
        base_multi: 4,
        times_multi: 1.5,
        total_multi: 6,
        final_score: 11532,
        percentile_rank: 12.5,
        rank_position: 1,
        active_players_count: 8,
        combos: [
          {
            code: "quinte_de_genre",
            detail: "5 films ANI",
            family: "programme",
            multi_add: 1,
            display_name: "Quinte de genre",
            room_numbers: [
              1,
              2,
              3,
              4,
              5
            ],
            surcharges_used: 0
          },
          {
            code: "cycle_acteur_3",
            detail: "Christian Clavier (3+ films)",
            family: "lien",
            multi_add: 1,
            display_name: "Cycle Acteur (\xD73)",
            room_numbers: [
              2,
              4,
              5
            ],
            surcharges_used: 2
          }
        ],
        breakdown: {
          slots: [
            {
              rank: 9,
              title: "L\xE9o, le chant des oc\xE9ans",
              salles: 402,
              film_id: "f0747d15-22cc-435c-9c58-0e07aec2bb08",
              is_dead: false,
              stickers: [
                {
                  code: "premiere_seance",
                  name: "Premi\xE8re s\xE9ance",
                  family: "pari",
                  reason: "Semaine S1 (cible S1)",
                  chips_add: 0,
                  multi_add: 0.2,
                  triggered: true,
                  multi_times: 1
                }
              ],
              video_id: "film_677558",
              case_tier: 2,
              echo_chips: 0,
              dead_reason: null,
              film_status: "IN_THEATERS",
              poster_path: "https://image.tmdb.org/t/p/w500/23g34ZNq9bzwh5by7tAS3AvOoFz.jpg",
              room_number: 1,
              top20_chips: 100,
              week_number: 1,
              metric_chips: 200,
              metric_value: 148900,
              case_multi_add: 0.2,
              current_rarity: "uncommon",
              rarity_at_pull: "uncommon",
              case_finish_code: "holo_prismatic",
              case_multi_times: 1,
              slot_total_chips: 300,
              case_display_name: "Prismatique",
              immunite_floor_applied: false
            },
            {
              rank: null,
              title: "Le Myst\xE8re Lucy Lost",
              salles: 96,
              film_id: "bc68606b-f70a-480d-84ba-9a8c00437392",
              is_dead: false,
              stickers: [
                {
                  code: "marquee_cameo",
                  name: "Cam\xE9o",
                  family: "surcharge",
                  reason: "Surcharge active (Christian Clavier)",
                  chips_add: 0,
                  multi_add: 0,
                  triggered: true,
                  multi_times: 1
                },
                {
                  code: "echo",
                  name: "Bouche-\xE0-oreille",
                  family: "pari",
                  reason: "+12 jetons (20 % des 60 jetons S-1 \xB7 plancher hors classement)",
                  chips_add: 12,
                  multi_add: 0,
                  triggered: true,
                  multi_times: 1
                }
              ],
              video_id: "film_1217954",
              case_tier: 3,
              echo_chips: 12,
              dead_reason: null,
              film_status: "IN_THEATERS",
              poster_path: "https://image.tmdb.org/t/p/w500/x8nQb8yJuQsnaniRrtAujAGO0fC.jpg",
              room_number: 2,
              top20_chips: 0,
              week_number: 8,
              metric_chips: 60,
              metric_value: 22640,
              case_multi_add: 0.4,
              current_rarity: "epic",
              rarity_at_pull: "epic",
              case_finish_code: "holo_gold",
              case_multi_times: 1,
              slot_total_chips: 72,
              case_display_name: "Gold",
              immunite_floor_applied: false
            },
            {
              rank: 3,
              title: "Le Chat Chapeaut\xE9",
              salles: 540,
              film_id: "a8229f43-95ff-492f-b227-de78e0e94e11",
              is_dead: false,
              stickers: [
                {
                  code: "outsider",
                  name: "Outsider",
                  family: "pari",
                  reason: "Tir\xE9e rare \xB7 Rang #3",
                  chips_add: 0,
                  multi_add: 0,
                  triggered: false,
                  multi_times: 1
                }
              ],
              video_id: "film_1117898",
              case_tier: 1,
              echo_chips: 0,
              dead_reason: null,
              film_status: "IN_THEATERS",
              poster_path: "https://image.tmdb.org/t/p/w500/jBcFgdERUGw0au9fYZc5X9M8Dfs.jpg",
              room_number: 3,
              top20_chips: 150,
              week_number: 2,
              metric_chips: 300,
              metric_value: 312450,
              case_multi_add: 0.1,
              current_rarity: "rare",
              rarity_at_pull: "rare",
              case_finish_code: "holo_foil",
              case_multi_times: 1,
              slot_total_chips: 450,
              case_display_name: "Foil",
              immunite_floor_applied: false
            },
            {
              rank: 1,
              title: "Ast\xE9rix : Le Royaume de Nubie",
              salles: 812,
              film_id: "4dd76e95-1889-4a98-a1c0-8c2e9f5488a8",
              is_dead: false,
              stickers: [
                {
                  code: "file_attente",
                  name: "File d'attente",
                  family: "pari",
                  reason: "#5 le plus programm\xE9 (2 joueurs)",
                  chips_add: 0,
                  multi_add: 0,
                  triggered: false,
                  multi_times: 1
                },
                {
                  code: "ticket_stub",
                  name: "Talon de ticket",
                  family: "acquis",
                  reason: "Acquis : +0.1 multi",
                  chips_add: 0,
                  multi_add: 0.1,
                  triggered: true,
                  multi_times: 1
                }
              ],
              video_id: "film_1084728",
              case_tier: 0,
              echo_chips: 0,
              dead_reason: null,
              film_status: "IN_THEATERS",
              poster_path: "https://image.tmdb.org/t/p/w500/p6PFYB8TSFrVcF2eFTIt39cL4eK.jpg",
              room_number: 4,
              top20_chips: 200,
              week_number: 3,
              metric_chips: 400,
              metric_value: 642300,
              case_multi_add: 0,
              current_rarity: "mythic",
              rarity_at_pull: "mythic",
              case_finish_code: "none",
              case_multi_times: 1,
              slot_total_chips: 600,
              case_display_name: "Standard",
              immunite_floor_applied: false
            },
            {
              rank: 2,
              title: "Billie, \xE0 la crois\xE9e des mondes",
              salles: 655,
              film_id: "206a19f5-b179-4984-957f-5282bc55e045",
              is_dead: false,
              stickers: [
                {
                  code: "llama",
                  name: "Lama copieur",
                  family: "joker",
                  reason: "Surcharge active (Christian Clavier)",
                  chips_add: 0,
                  multi_add: 0,
                  triggered: true,
                  copied_code: "marquee_cameo",
                  copied_name: "Cam\xE9o",
                  multi_times: 1,
                  copied_from_room: 2
                }
              ],
              video_id: "film_1538497",
              case_tier: 4,
              echo_chips: 0,
              dead_reason: null,
              film_status: "IN_THEATERS",
              poster_path: "https://image.tmdb.org/t/p/w500/oifSgkd0jb7ycHUld3IKRVCvmyZ.jpg",
              room_number: 5,
              top20_chips: 150,
              week_number: 4,
              metric_chips: 350,
              metric_value: 431800,
              case_multi_add: 0,
              current_rarity: "mythic",
              rarity_at_pull: "mythic",
              case_finish_code: "holo_glitch",
              case_multi_times: 1.5,
              slot_total_chips: 500,
              case_display_name: "Glitch",
              immunite_floor_applied: false
            }
          ],
          combos: [
            {
              code: "quinte_de_genre",
              detail: "5 films ANI",
              family: "programme",
              multi_add: 1,
              display_name: "Quinte de genre",
              room_numbers: [
                1,
                2,
                3,
                4,
                5
              ],
              surcharges_used: 0
            },
            {
              code: "cycle_acteur_3",
              detail: "Christian Clavier (3+ films)",
              family: "lien",
              multi_add: 1,
              display_name: "Cycle Acteur (\xD73)",
              room_numbers: [
                2,
                4,
                5
              ],
              surcharges_used: 2
            }
          ],
          base_multi: 4,
          final_score: 11532,
          metric_used: "entrees",
          times_multi: 1.5,
          total_chips: 1922,
          total_multi: 6,
          case_multi_add: 0.7,
          config_version: "v1",
          combo_multi_add: 2,
          sticker_multi_add: 0.3
        },
        recalc_count: 0
      },
      collection_events: {
        upgrades: [
          {
            rank: 3,
            title: "Le Chat Chapeaut\xE9",
            film_id: "a8229f43-95ff-492f-b227-de78e0e94e11",
            video_id: "film_1117898",
            new_rarity: "legendary",
            old_rarity: "rare",
            cards_stamped: 12,
            cancelled_trades: 0,
            owned_copies: 4,
            lowest_pull_rarity: "rare",
            upgraded_label: "UPGRADED \u2014 was Rare"
          },
          {
            rank: 9,
            title: "L\xE9o, le chant des oc\xE9ans",
            film_id: "f0747d15-22cc-435c-9c58-0e07aec2bb08",
            video_id: "film_677558",
            new_rarity: "epic",
            old_rarity: "uncommon",
            cards_stamped: 6,
            cancelled_trades: 0,
            owned_copies: 3,
            lowest_pull_rarity: "uncommon",
            upgraded_label: "UPGRADED \u2014 was Uncommon"
          },
          {
            rank: 14,
            title: "Behemoth!",
            film_id: "3e45bb07-733f-4b7f-848e-7aba990d1987",
            video_id: "film_1452168",
            new_rarity: "rare",
            old_rarity: "uncommon",
            cards_stamped: 10,
            cancelled_trades: 0,
            owned_copies: 2,
            lowest_pull_rarity: "uncommon",
            upgraded_label: "UPGRADED \u2014 was Uncommon"
          }
        ],
        archives: [
          {
            label: "DERNI\xC8RE S\xC9ANCE 22/12/2026",
            title: "Louve, une vie dans les Alpes",
            film_id: "516c1a5e-d7b6-4a0d-ba7b-eadd3b9b3c09",
            video_id: "film_1782593",
            career_stats: {
              best_rank: null,
              peak_salles: null,
              total_entrees: 0,
              total_seances: 0,
              weeks_in_theaters: 0
            },
            cards_stamped: 5,
            last_showing_date: "2026-12-22",
            owned_copies: 3
          }
        ]
      }
    },
    weeks: [
      {
        week_key: "2026-W51",
        week_start_date: "2026-12-16",
        published_at: "2026-12-23T14:00:00+00:00",
        metric_used: "entrees",
        config_version: "v1",
        recalc_count: 0,
        played: true,
        final_score: 11532,
        total_chips: 1922,
        total_multi: 6,
        percentile_rank: 12.5
      },
      {
        week_key: "2026-W50",
        week_start_date: "2026-12-09",
        published_at: "2026-12-16T14:00:00+00:00",
        metric_used: "entrees",
        config_version: "v1",
        recalc_count: 0,
        played: true,
        final_score: 8232,
        total_chips: 1960,
        total_multi: 4.2,
        percentile_rank: 20
      }
    ],
    clubs: {
      clubs: [
        {
          club_id: "demo-club",
          name: "Les Navets",
          invite_code: "NAVETS",
          members: [
            {
              user_id: "demo-0",
              handle: "JeanPipou",
              avatar: {
                tenue: "mariniere",
                espece: "renard",
                chapeau: "bob",
                fourrure: 0,
                accessoire: "lunettes"
              },
              is_me: true,
              paper: 0,
              score: 11532,
              first_film: null
            },
            {
              user_id: "demo-1",
              handle: "lea_cinema",
              avatar: {
                tenue: "confiseur",
                espece: "chat",
                chapeau: "casquette",
                fourrure: 1,
                accessoire: "ticket"
              },
              is_me: false,
              paper: 1,
              score: 5792,
              first_film: null
            },
            {
              user_id: "demo-2",
              handle: "thibaut_test",
              avatar: {
                tenue: "ouvreur",
                espece: "lapin",
                chapeau: "beret",
                fourrure: 0,
                accessoire: "popcorn"
              },
              is_me: false,
              paper: 2,
              score: 2160,
              first_film: null
            },
            {
              user_id: "demo-3",
              handle: "lowres_hero",
              avatar: null,
              is_me: false,
              paper: 3,
              score: 1197,
              first_film: null
            }
          ],
          new_notes: 0,
          has_trade_offer: false
        }
      ],
      week_key: "2026-W51",
      published_at: "2026-12-23T14:00:00+00:00",
      max_members: 20
    }
  };

  // ../design/tape-report/seance/jeu.entree.ts
  var score = demoTapeReport_default.report.lineup_score;
  var club = demoTapeReport_default.clubs.clubs[0];
  var record = demoTapeReport_default.weeks[1].final_score;
  return __toCommonJS(jeu_entree_exports);
})();
/*! Bundled license information:

@capacitor/core/dist/index.js:
  (*! Capacitor: https://capacitorjs.com/ - MIT License *)
*/
