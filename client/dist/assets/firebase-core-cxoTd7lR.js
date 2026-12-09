/**
 * @license
 * Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const ya=()=>{};var Or={};/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const ws=function(n){const e=[];let i=0;for(let r=0;r<n.length;r++){let o=n.charCodeAt(r);o<128?e[i++]=o:o<2048?(e[i++]=o>>6|192,e[i++]=o&63|128):(o&64512)===55296&&r+1<n.length&&(n.charCodeAt(r+1)&64512)===56320?(o=65536+((o&1023)<<10)+(n.charCodeAt(++r)&1023),e[i++]=o>>18|240,e[i++]=o>>12&63|128,e[i++]=o>>6&63|128,e[i++]=o&63|128):(e[i++]=o>>12|224,e[i++]=o>>6&63|128,e[i++]=o&63|128)}return e},wa=function(n){const e=[];let i=0,r=0;for(;i<n.length;){const o=n[i++];if(o<128)e[r++]=String.fromCharCode(o);else if(o>191&&o<224){const c=n[i++];e[r++]=String.fromCharCode((o&31)<<6|c&63)}else if(o>239&&o<365){const c=n[i++],l=n[i++],y=n[i++],_=((o&7)<<18|(c&63)<<12|(l&63)<<6|y&63)-65536;e[r++]=String.fromCharCode(55296+(_>>10)),e[r++]=String.fromCharCode(56320+(_&1023))}else{const c=n[i++],l=n[i++];e[r++]=String.fromCharCode((o&15)<<12|(c&63)<<6|l&63)}}return e.join("")},Is={byteToCharMap_:null,charToByteMap_:null,byteToCharMapWebSafe_:null,charToByteMapWebSafe_:null,ENCODED_VALS_BASE:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",get ENCODED_VALS(){return this.ENCODED_VALS_BASE+"+/="},get ENCODED_VALS_WEBSAFE(){return this.ENCODED_VALS_BASE+"-_."},HAS_NATIVE_SUPPORT:typeof atob=="function",encodeByteArray(n,e){if(!Array.isArray(n))throw Error("encodeByteArray takes an array as a parameter");this.init_();const i=e?this.byteToCharMapWebSafe_:this.byteToCharMap_,r=[];for(let o=0;o<n.length;o+=3){const c=n[o],l=o+1<n.length,y=l?n[o+1]:0,_=o+2<n.length,E=_?n[o+2]:0,S=c>>2,b=(c&3)<<4|y>>4;let C=(y&15)<<2|E>>6,N=E&63;_||(N=64,l||(C=64)),r.push(i[S],i[b],i[C],i[N])}return r.join("")},encodeString(n,e){return this.HAS_NATIVE_SUPPORT&&!e?btoa(n):this.encodeByteArray(ws(n),e)},decodeString(n,e){return this.HAS_NATIVE_SUPPORT&&!e?atob(n):wa(this.decodeStringToByteArray(n,e))},decodeStringToByteArray(n,e){this.init_();const i=e?this.charToByteMapWebSafe_:this.charToByteMap_,r=[];for(let o=0;o<n.length;){const c=i[n.charAt(o++)],y=o<n.length?i[n.charAt(o)]:0;++o;const E=o<n.length?i[n.charAt(o)]:64;++o;const b=o<n.length?i[n.charAt(o)]:64;if(++o,c==null||y==null||E==null||b==null)throw new Ia;const C=c<<2|y>>4;if(r.push(C),E!==64){const N=y<<4&240|E>>2;if(r.push(N),b!==64){const D=E<<6&192|b;r.push(D)}}}return r},init_(){if(!this.byteToCharMap_){this.byteToCharMap_={},this.charToByteMap_={},this.byteToCharMapWebSafe_={},this.charToByteMapWebSafe_={};for(let n=0;n<this.ENCODED_VALS.length;n++)this.byteToCharMap_[n]=this.ENCODED_VALS.charAt(n),this.charToByteMap_[this.byteToCharMap_[n]]=n,this.byteToCharMapWebSafe_[n]=this.ENCODED_VALS_WEBSAFE.charAt(n),this.charToByteMapWebSafe_[this.byteToCharMapWebSafe_[n]]=n,n>=this.ENCODED_VALS_BASE.length&&(this.charToByteMap_[this.ENCODED_VALS_WEBSAFE.charAt(n)]=n,this.charToByteMapWebSafe_[this.ENCODED_VALS.charAt(n)]=n)}}};class Ia extends Error{constructor(){super(...arguments),this.name="DecodeBase64StringError"}}const _a=function(n){const e=ws(n);return Is.encodeByteArray(e,!0)},tn=function(n){return _a(n).replace(/\./g,"")},_s=function(n){try{return Is.decodeString(n,!0)}catch(e){console.error("base64Decode failed: ",e)}return null};/**
 * @license
 * Copyright 2022 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function va(){if(typeof self<"u")return self;if(typeof window<"u")return window;if(typeof global<"u")return global;throw new Error("Unable to locate global object.")}/**
 * @license
 * Copyright 2022 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ea=()=>va().__FIREBASE_DEFAULTS__,Ta=()=>{if(typeof process>"u"||typeof Or>"u")return;const n=Or.__FIREBASE_DEFAULTS__;if(n)return JSON.parse(n)},ba=()=>{if(typeof document>"u")return;let n;try{n=document.cookie.match(/__FIREBASE_DEFAULTS__=([^;]+)/)}catch{return}const e=n&&_s(n[1]);return e&&JSON.parse(e)},dn=()=>{try{return ya()||Ea()||Ta()||ba()}catch(n){console.info(`Unable to get __FIREBASE_DEFAULTS__ due to: ${n}`);return}},vs=n=>dn()?.emulatorHosts?.[n],Bf=n=>{const e=vs(n);if(!e)return;const i=e.lastIndexOf(":");if(i<=0||i+1===e.length)throw new Error(`Invalid host ${e} with no separate hostname and port!`);const r=parseInt(e.substring(i+1),10);return e[0]==="["?[e.substring(1,i-1),r]:[e.substring(0,i),r]},Es=()=>dn()?.config,Ts=n=>dn()?.[`_${n}`];/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class bs{constructor(){this.reject=()=>{},this.resolve=()=>{},this.promise=new Promise((e,i)=>{this.resolve=e,this.reject=i})}wrapCallback(e){return(i,r)=>{i?this.reject(i):this.resolve(r),typeof e=="function"&&(this.promise.catch(()=>{}),e.length===1?e(i):e(i,r))}}}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Hf(n,e){if(n.uid)throw new Error('The "uid" field is no longer supported by mockUserToken. Please use "sub" instead for Firebase Auth User ID.');const i={alg:"none",type:"JWT"},r=e||"demo-project",o=n.iat||0,c=n.sub||n.user_id;if(!c)throw new Error("mockUserToken must contain 'sub' or 'user_id' field!");const l={iss:`https://securetoken.google.com/${r}`,aud:r,iat:o,exp:o+3600,auth_time:o,sub:c,user_id:c,firebase:{sign_in_provider:"custom",identities:{}},...n};return[tn(JSON.stringify(i)),tn(JSON.stringify(l)),""].join(".")}/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function $(){return typeof navigator<"u"&&typeof navigator.userAgent=="string"?navigator.userAgent:""}function Sa(){return typeof window<"u"&&!!(window.cordova||window.phonegap||window.PhoneGap)&&/ios|iphone|ipod|ipad|android|blackberry|iemobile/i.test($())}function Aa(){const n=dn()?.forceEnvironment;if(n==="node")return!0;if(n==="browser")return!1;try{return Object.prototype.toString.call(global.process)==="[object process]"}catch{return!1}}function Ca(){return typeof navigator<"u"&&navigator.userAgent==="Cloudflare-Workers"}function hi(){const n=typeof chrome=="object"?chrome.runtime:typeof browser=="object"?browser.runtime:void 0;return typeof n=="object"&&n.id!==void 0}function Pa(){return typeof navigator=="object"&&navigator.product==="ReactNative"}function Ra(){const n=$();return n.indexOf("MSIE ")>=0||n.indexOf("Trident/")>=0}function $f(){return!Aa()&&!!navigator.userAgent&&navigator.userAgent.includes("Safari")&&!navigator.userAgent.includes("Chrome")}function ui(){try{return typeof indexedDB=="object"}catch{return!1}}function fi(){return new Promise((n,e)=>{try{let i=!0;const r="validate-browser-context-for-indexeddb-analytics-module",o=self.indexedDB.open(r);o.onsuccess=()=>{o.result.close(),i||self.indexedDB.deleteDatabase(r),n(!0)},o.onupgradeneeded=()=>{i=!1},o.onerror=()=>{e(o.error?.message||"")}}catch(i){e(i)}})}function Ss(){return!(typeof navigator>"u"||!navigator.cookieEnabled)}/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const ka="FirebaseError";class oe extends Error{constructor(e,i,r){super(i),this.code=e,this.customData=r,this.name=ka,Object.setPrototypeOf(this,oe.prototype),Error.captureStackTrace&&Error.captureStackTrace(this,qe.prototype.create)}}class qe{constructor(e,i,r){this.service=e,this.serviceName=i,this.errors=r}create(e,...i){const r=i[0]||{},o=`${this.service}/${e}`,c=this.errors[e],l=c?Oa(c,r):"Error",y=`${this.serviceName}: ${l} (${o}).`;return new oe(o,y,r)}}function Oa(n,e){try{let i=0,r="";for(;i<n.length;){const o=n.indexOf("{$",i);if(o===-1){r+=n.substring(i);break}const c=n.indexOf("}",o+2);if(c===-1){r+=n.substring(i);break}const l=n.substring(o+2,c),y=e[l];r+=n.substring(i,o)+(y!=null?String(y):`<${l}?>`),i=c+1}return r}catch{return n}}function Da(n){for(const e in n)if(Object.prototype.hasOwnProperty.call(n,e))return!1;return!0}function $e(n,e){if(n===e)return!0;const i=Object.keys(n),r=Object.keys(e);for(const o of i){if(!r.includes(o))return!1;const c=n[o],l=e[o];if(Dr(c)&&Dr(l)){if(!$e(c,l))return!1}else if(c!==l)return!1}for(const o of r)if(!i.includes(o))return!1;return!0}function Dr(n){return n!==null&&typeof n=="object"}/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function At(n){const e=[];for(const[i,r]of Object.entries(n))Array.isArray(r)?r.forEach(o=>{e.push(encodeURIComponent(i)+"="+encodeURIComponent(o))}):e.push(encodeURIComponent(i)+"="+encodeURIComponent(r));return e.length?"&"+e.join("&"):""}function _t(n){const e={};return n.replace(/^\?/,"").split("&").forEach(r=>{if(r){const[o,c]=r.split("=");e[decodeURIComponent(o)]=decodeURIComponent(c)}}),e}function vt(n){const e=n.indexOf("?");if(!e)return"";const i=n.indexOf("#",e);return n.substring(e,i>0?i:void 0)}function Na(n,e){const i=new La(n,e);return i.subscribe.bind(i)}class La{constructor(e,i){this.observers=[],this.unsubscribes=[],this.observerCount=0,this.task=Promise.resolve(),this.finalized=!1,this.onNoObservers=i,this.task.then(()=>{e(this)}).catch(r=>{this.error(r)})}next(e){this.forEachObserver(i=>{i.next(e)})}error(e){this.forEachObserver(i=>{i.error(e)}),this.close(e)}complete(){this.forEachObserver(e=>{e.complete()}),this.close()}subscribe(e,i,r){let o;if(e===void 0&&i===void 0&&r===void 0)throw new Error("Missing Observer.");Ma(e,["next","error","complete"])?o=e:o={next:e,error:i,complete:r},o.next===void 0&&(o.next=zn),o.error===void 0&&(o.error=zn),o.complete===void 0&&(o.complete=zn);const c=this.unsubscribeOne.bind(this,this.observers.length);return this.finalized&&this.task.then(()=>{try{this.finalError?o.error(this.finalError):o.complete()}catch{}}),this.observers.push(o),c}unsubscribeOne(e){this.observers===void 0||this.observers[e]===void 0||(delete this.observers[e],this.observerCount-=1,this.observerCount===0&&this.onNoObservers!==void 0&&this.onNoObservers(this))}forEachObserver(e){if(!this.finalized)for(let i=0;i<this.observers.length;i++)this.sendOne(i,e)}sendOne(e,i){this.task.then(()=>{if(this.observers!==void 0&&this.observers[e]!==void 0)try{i(this.observers[e])}catch(r){typeof console<"u"&&console.error&&console.error(r)}})}close(e){this.finalized||(this.finalized=!0,e!==void 0&&(this.finalError=e),this.task.then(()=>{this.observers=void 0,this.onNoObservers=void 0}))}}function Ma(n,e){if(typeof n!="object"||n===null)return!1;for(const i of e)if(i in n&&typeof n[i]=="function")return!0;return!1}function zn(){}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ua=1e3,xa=2,Fa=4*60*60*1e3,ja=.5;function Nr(n,e=Ua,i=xa){const r=e*Math.pow(i,n),o=Math.round(ja*r*(Math.random()-.5)*2);return Math.min(Fa,r+o)}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function G(n){return n&&n._delegate?n._delegate:n}/**
 * @license
 * Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function di(n){try{return(n.startsWith("http://")||n.startsWith("https://")?new URL(n).hostname:n).endsWith(".cloudworkstations.dev")}catch{return!1}}async function Ba(n){return(await fetch(n,{credentials:"include"})).ok}class re{constructor(e,i,r){this.name=e,this.instanceFactory=i,this.type=r,this.multipleInstances=!1,this.serviceProps={},this.instantiationMode="LAZY",this.onInstanceCreated=null}setInstantiationMode(e){return this.instantiationMode=e,this}setMultipleInstances(e){return this.multipleInstances=e,this}setServiceProps(e){return this.serviceProps=e,this}setInstanceCreatedCallback(e){return this.onInstanceCreated=e,this}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Fe="[DEFAULT]";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Ha{constructor(e,i){this.name=e,this.container=i,this.component=null,this.instances=new Map,this.instancesDeferred=new Map,this.instancesOptions=new Map,this.onInitCallbacks=new Map}get(e){const i=this.normalizeInstanceIdentifier(e);if(!this.instancesDeferred.has(i)){const r=new bs;if(this.instancesDeferred.set(i,r),this.isInitialized(i)||this.shouldAutoInitialize())try{const o=this.getOrInitializeService({instanceIdentifier:i});o&&r.resolve(o)}catch{}}return this.instancesDeferred.get(i).promise}getImmediate(e){const i=this.normalizeInstanceIdentifier(e?.identifier),r=e?.optional??!1;if(this.isInitialized(i)||this.shouldAutoInitialize())try{return this.getOrInitializeService({instanceIdentifier:i})}catch(o){if(r)return null;throw o}else{if(r)return null;throw Error(`Service ${this.name} is not available`)}}getComponent(){return this.component}setComponent(e){if(e.name!==this.name)throw Error(`Mismatching Component ${e.name} for Provider ${this.name}.`);if(this.component)throw Error(`Component for ${this.name} has already been provided`);if(this.component=e,!!this.shouldAutoInitialize()){if(Va(e))try{this.getOrInitializeService({instanceIdentifier:Fe})}catch{}for(const[i,r]of this.instancesDeferred.entries()){const o=this.normalizeInstanceIdentifier(i);try{const c=this.getOrInitializeService({instanceIdentifier:o});r.resolve(c)}catch{}}}}clearInstance(e=Fe){this.instancesDeferred.delete(e),this.instancesOptions.delete(e),this.instances.delete(e)}async delete(){const e=Array.from(this.instances.values());await Promise.all([...e.filter(i=>"INTERNAL"in i).map(i=>i.INTERNAL.delete()),...e.filter(i=>"_delete"in i).map(i=>i._delete())])}isComponentSet(){return this.component!=null}isInitialized(e=Fe){return this.instances.has(e)}getOptions(e=Fe){return this.instancesOptions.get(e)||{}}initialize(e={}){const{options:i={}}=e,r=this.normalizeInstanceIdentifier(e.instanceIdentifier);if(this.isInitialized(r))throw Error(`${this.name}(${r}) has already been initialized`);if(!this.isComponentSet())throw Error(`Component ${this.name} has not been registered yet`);const o=this.getOrInitializeService({instanceIdentifier:r,options:i});for(const[c,l]of this.instancesDeferred.entries()){const y=this.normalizeInstanceIdentifier(c);r===y&&l.resolve(o)}return o}onInit(e,i){const r=this.normalizeInstanceIdentifier(i),o=this.onInitCallbacks.get(r)??new Set;o.add(e),this.onInitCallbacks.set(r,o);const c=this.instances.get(r);return c&&e(c,r),()=>{o.delete(e)}}invokeOnInitCallbacks(e,i){const r=this.onInitCallbacks.get(i);if(r)for(const o of r)try{o(e,i)}catch{}}getOrInitializeService({instanceIdentifier:e,options:i={}}){let r=this.instances.get(e);if(!r&&this.component&&(r=this.component.instanceFactory(this.container,{instanceIdentifier:$a(e),options:i}),this.instances.set(e,r),this.instancesOptions.set(e,i),this.invokeOnInitCallbacks(r,e),this.component.onInstanceCreated))try{this.component.onInstanceCreated(this.container,e,r)}catch{}return r||null}normalizeInstanceIdentifier(e=Fe){return this.component?this.component.multipleInstances?e:Fe:e}shouldAutoInitialize(){return!!this.component&&this.component.instantiationMode!=="EXPLICIT"}}function $a(n){return n===Fe?void 0:n}function Va(n){return n.instantiationMode==="EAGER"}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Wa{constructor(e){this.name=e,this.providers=new Map}addComponent(e){const i=this.getProvider(e.name);if(i.isComponentSet())throw new Error(`Component ${e.name} has already been registered with ${this.name}`);i.setComponent(e)}addOrOverwriteComponent(e){this.getProvider(e.name).isComponentSet()&&this.providers.delete(e.name),this.addComponent(e)}getProvider(e){if(this.providers.has(e))return this.providers.get(e);const i=new Ha(e,this);return this.providers.set(e,i),i}getProviders(){return Array.from(this.providers.values())}}/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */var k;(function(n){n[n.DEBUG=0]="DEBUG",n[n.VERBOSE=1]="VERBOSE",n[n.INFO=2]="INFO",n[n.WARN=3]="WARN",n[n.ERROR=4]="ERROR",n[n.SILENT=5]="SILENT"})(k||(k={}));const za={debug:k.DEBUG,verbose:k.VERBOSE,info:k.INFO,warn:k.WARN,error:k.ERROR,silent:k.SILENT},Ga=k.INFO,qa={[k.DEBUG]:"log",[k.VERBOSE]:"log",[k.INFO]:"info",[k.WARN]:"warn",[k.ERROR]:"error"},Ka=(n,e,...i)=>{if(e<n.logLevel)return;const r=new Date().toISOString(),o=qa[e];if(o)console[o](`[${r}]  ${n.name}:`,...i);else throw new Error(`Attempted to log a message with an invalid logType (value: ${e})`)};class pi{constructor(e){this.name=e,this._logLevel=Ga,this._logHandler=Ka,this._userLogHandler=null}get logLevel(){return this._logLevel}set logLevel(e){if(!(e in k))throw new TypeError(`Invalid value "${e}" assigned to \`logLevel\``);this._logLevel=e}setLogLevel(e){this._logLevel=typeof e=="string"?za[e]:e}get logHandler(){return this._logHandler}set logHandler(e){if(typeof e!="function")throw new TypeError("Value assigned to `logHandler` must be a function");this._logHandler=e}get userLogHandler(){return this._userLogHandler}set userLogHandler(e){this._userLogHandler=e}debug(...e){this._userLogHandler&&this._userLogHandler(this,k.DEBUG,...e),this._logHandler(this,k.DEBUG,...e)}log(...e){this._userLogHandler&&this._userLogHandler(this,k.VERBOSE,...e),this._logHandler(this,k.VERBOSE,...e)}info(...e){this._userLogHandler&&this._userLogHandler(this,k.INFO,...e),this._logHandler(this,k.INFO,...e)}warn(...e){this._userLogHandler&&this._userLogHandler(this,k.WARN,...e),this._logHandler(this,k.WARN,...e)}error(...e){this._userLogHandler&&this._userLogHandler(this,k.ERROR,...e),this._logHandler(this,k.ERROR,...e)}}const Ja=(n,e)=>e.some(i=>n instanceof i);let Lr,Mr;function Ya(){return Lr||(Lr=[IDBDatabase,IDBObjectStore,IDBIndex,IDBCursor,IDBTransaction])}function Xa(){return Mr||(Mr=[IDBCursor.prototype.advance,IDBCursor.prototype.continue,IDBCursor.prototype.continuePrimaryKey])}const As=new WeakMap,ti=new WeakMap,Cs=new WeakMap,Gn=new WeakMap,gi=new WeakMap;function Qa(n){const e=new Promise((i,r)=>{const o=()=>{n.removeEventListener("success",c),n.removeEventListener("error",l)},c=()=>{i(Oe(n.result)),o()},l=()=>{r(n.error),o()};n.addEventListener("success",c),n.addEventListener("error",l)});return e.then(i=>{i instanceof IDBCursor&&As.set(i,n)}).catch(()=>{}),gi.set(e,n),e}function Za(n){if(ti.has(n))return;const e=new Promise((i,r)=>{const o=()=>{n.removeEventListener("complete",c),n.removeEventListener("error",l),n.removeEventListener("abort",l)},c=()=>{i(),o()},l=()=>{r(n.error||new DOMException("AbortError","AbortError")),o()};n.addEventListener("complete",c),n.addEventListener("error",l),n.addEventListener("abort",l)});ti.set(n,e)}let ni={get(n,e,i){if(n instanceof IDBTransaction){if(e==="done")return ti.get(n);if(e==="objectStoreNames")return n.objectStoreNames||Cs.get(n);if(e==="store")return i.objectStoreNames[1]?void 0:i.objectStore(i.objectStoreNames[0])}return Oe(n[e])},set(n,e,i){return n[e]=i,!0},has(n,e){return n instanceof IDBTransaction&&(e==="done"||e==="store")?!0:e in n}};function ec(n){ni=n(ni)}function tc(n){return n===IDBDatabase.prototype.transaction&&!("objectStoreNames"in IDBTransaction.prototype)?function(e,...i){const r=n.call(qn(this),e,...i);return Cs.set(r,e.sort?e.sort():[e]),Oe(r)}:Xa().includes(n)?function(...e){return n.apply(qn(this),e),Oe(As.get(this))}:function(...e){return Oe(n.apply(qn(this),e))}}function nc(n){return typeof n=="function"?tc(n):(n instanceof IDBTransaction&&Za(n),Ja(n,Ya())?new Proxy(n,ni):n)}function Oe(n){if(n instanceof IDBRequest)return Qa(n);if(Gn.has(n))return Gn.get(n);const e=nc(n);return e!==n&&(Gn.set(n,e),gi.set(e,n)),e}const qn=n=>gi.get(n);function Ps(n,e,{blocked:i,upgrade:r,blocking:o,terminated:c}={}){const l=indexedDB.open(n,e),y=Oe(l);return r&&l.addEventListener("upgradeneeded",_=>{r(Oe(l.result),_.oldVersion,_.newVersion,Oe(l.transaction),_)}),i&&l.addEventListener("blocked",_=>i(_.oldVersion,_.newVersion,_)),y.then(_=>{c&&_.addEventListener("close",()=>c()),o&&_.addEventListener("versionchange",E=>o(E.oldVersion,E.newVersion,E))}).catch(()=>{}),y}const ic=["get","getKey","getAll","getAllKeys","count"],rc=["put","add","delete","clear"],Kn=new Map;function Ur(n,e){if(!(n instanceof IDBDatabase&&!(e in n)&&typeof e=="string"))return;if(Kn.get(e))return Kn.get(e);const i=e.replace(/FromIndex$/,""),r=e!==i,o=rc.includes(i);if(!(i in(r?IDBIndex:IDBObjectStore).prototype)||!(o||ic.includes(i)))return;const c=async function(l,...y){const _=this.transaction(l,o?"readwrite":"readonly");let E=_.store;return r&&(E=E.index(y.shift())),(await Promise.all([E[i](...y),o&&_.done]))[0]};return Kn.set(e,c),c}ec(n=>({...n,get:(e,i,r)=>Ur(e,i)||n.get(e,i,r),has:(e,i)=>!!Ur(e,i)||n.has(e,i)}));/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class sc{constructor(e){this.container=e}getPlatformInfoString(){return this.container.getProviders().map(i=>{if(oc(i)){const r=i.getImmediate();return`${r.library}/${r.version}`}else return null}).filter(i=>i).join(" ")}}function oc(n){return n.getComponent()?.type==="VERSION"}const ii="@firebase/app",xr="0.16.7";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const se=new pi("@firebase/app"),ac="@firebase/app-compat",cc="@firebase/analytics-compat",lc="@firebase/analytics",hc="@firebase/app-check-compat",uc="@firebase/app-check",fc="@firebase/auth",dc="@firebase/auth-compat",pc="@firebase/crashlytics",gc="@firebase/database",mc="@firebase/data-connect",yc="@firebase/database-compat",wc="@firebase/functions",Ic="@firebase/functions-compat",_c="@firebase/installations",vc="@firebase/installations-compat",Ec="@firebase/messaging",Tc="@firebase/messaging-compat",bc="@firebase/performance",Sc="@firebase/performance-compat",Ac="@firebase/remote-config",Cc="@firebase/remote-config-compat",Pc="@firebase/storage",Rc="@firebase/storage-compat",kc="@firebase/firestore",Oc="@firebase/ai",Dc="@firebase/firestore-compat",Nc="firebase",Lc="13.4.0";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const ri="[DEFAULT]",Mc={[ii]:"fire-core",[ac]:"fire-core-compat",[lc]:"fire-analytics",[cc]:"fire-analytics-compat",[uc]:"fire-app-check",[hc]:"fire-app-check-compat",[fc]:"fire-auth",[dc]:"fire-auth-compat",[pc]:"fire-cls",[gc]:"fire-rtdb",[mc]:"fire-data-connect",[yc]:"fire-rtdb-compat",[wc]:"fire-fn",[Ic]:"fire-fn-compat",[_c]:"fire-iid",[vc]:"fire-iid-compat",[Ec]:"fire-fcm",[Tc]:"fire-fcm-compat",[bc]:"fire-perf",[Sc]:"fire-perf-compat",[Ac]:"fire-rc",[Cc]:"fire-rc-compat",[Pc]:"fire-gcs",[Rc]:"fire-gcs-compat",[kc]:"fire-fst",[Dc]:"fire-fst-compat",[Oc]:"fire-vertex","fire-js":"fire-js",[Nc]:"fire-js-all"};/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const nn=new Map,Uc=new Map,si=new Map;function Fr(n,e){try{n.container.addComponent(e)}catch(i){se.debug(`Component ${e.name} failed to register with FirebaseApp ${n.name}`,i)}}function fe(n){const e=n.name;if(si.has(e))return se.debug(`There were multiple attempts to register component ${e}.`),!1;si.set(e,n);for(const i of nn.values())Fr(i,n);for(const i of Uc.values())Fr(i,n);return!0}function nt(n,e){const i=n.container.getProvider("heartbeat").getImmediate({optional:!0});return i&&i.triggerHeartbeat(),n.container.getProvider(e)}function K(n){return n==null?!1:n.settings!==void 0}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const xc={"no-app":"No Firebase App '{$appName}' has been created - call initializeApp() first","bad-app-name":"Illegal App name: '{$appName}'","duplicate-app":"Firebase App named '{$appName}' already exists with different {$mismatchedParam}. Existing: '{$oldValue}'. New: '{$newValue}'.","app-deleted":"Firebase App named '{$appName}' already deleted","server-app-deleted":"Firebase Server App has been deleted","no-options":"Need to provide options, when not being deployed to hosting via source.","invalid-app-argument":"firebase.{$appName}() takes either no argument or a Firebase App instance.","invalid-log-argument":"First argument to `onLog` must be null or a function.","idb-open":"Error thrown when opening IndexedDB. Original error: {$originalErrorMessage}.","idb-get":"Error thrown when reading from IndexedDB. Original error: {$originalErrorMessage}.","idb-set":"Error thrown when writing to IndexedDB. Original error: {$originalErrorMessage}.","idb-delete":"Error thrown when deleting from IndexedDB. Original error: {$originalErrorMessage}.","finalization-registry-not-supported":"FirebaseServerApp deleteOnDeref field defined but the JS runtime does not support FinalizationRegistry.","invalid-server-app-environment":"FirebaseServerApp is not for use in browser environments."},ce=new qe("app","Firebase",xc);/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Fc{constructor(e,i,r){this._isDeleted=!1,this._options={...e},this._config={...i},this._name=i.name,this._automaticDataCollectionEnabled=i.automaticDataCollectionEnabled,this._container=r,this.container.addComponent(new re("app",()=>this,"PUBLIC"))}get automaticDataCollectionEnabled(){return this.checkDestroyed(),this._automaticDataCollectionEnabled}set automaticDataCollectionEnabled(e){this.checkDestroyed(),this._automaticDataCollectionEnabled=e}get name(){return this.checkDestroyed(),this._name}get options(){return this.checkDestroyed(),this._options}get config(){return this.checkDestroyed(),this._config}get container(){return this._container}get isDeleted(){return this._isDeleted}set isDeleted(e){this._isDeleted=e}checkDestroyed(){if(this.isDeleted)throw ce.create("app-deleted",{appName:this._name})}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ct=Lc;function jc(n,e={}){let i=n;typeof e!="object"&&(e={name:e});const r={name:ri,automaticDataCollectionEnabled:!0,...e},o=r.name;if(typeof o!="string"||!o)throw ce.create("bad-app-name",{appName:String(o)});if(i||(i=Es()),!i)throw ce.create("no-options");const c=nn.get(o);if(c)if($e(i,c.options)){if($e(r,c.config))return c;throw ce.create("duplicate-app",{appName:o,mismatchedParam:"config",oldValue:JSON.stringify(c.config),newValue:JSON.stringify(r)})}else throw ce.create("duplicate-app",{appName:o,mismatchedParam:"options",oldValue:JSON.stringify(c.options),newValue:JSON.stringify(i)});const l=new Wa(o);for(const _ of si.values())l.addComponent(_);const y=new Fc(i,r,l);return nn.set(o,y),y}function Rs(n=ri){const e=nn.get(n);if(!e&&n===ri&&Es())return jc();if(!e)throw ce.create("no-app",{appName:n});return e}function ne(n,e,i){let r=Mc[n]??n;i&&(r+=`-${i}`);const o=r.match(/\s|\//),c=e.match(/\s|\//);if(o||c){const l=[`Unable to register library "${r}" with version "${e}":`];o&&l.push(`library name "${r}" contains illegal characters (whitespace or "/")`),o&&c&&l.push("and"),c&&l.push(`version name "${e}" contains illegal characters (whitespace or "/")`),se.warn(l.join(" "));return}fe(new re(`${r}-version`,()=>({library:r,version:e}),"VERSION"))}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Bc="firebase-heartbeat-database",Hc=1,bt="firebase-heartbeat-store";let Jn=null;function ks(){return Jn||(Jn=Ps(Bc,Hc,{upgrade:(n,e)=>{switch(e){case 0:try{n.createObjectStore(bt)}catch(i){console.warn(i)}}}}).catch(n=>{throw ce.create("idb-open",{originalErrorMessage:n.message})})),Jn}async function $c(n){try{const i=(await ks()).transaction(bt),r=await i.objectStore(bt).get(Os(n));return await i.done,r}catch(e){if(e instanceof oe)se.warn(e.message);else{const i=ce.create("idb-get",{originalErrorMessage:e?.message});se.warn(i.message)}}}async function jr(n,e){try{const r=(await ks()).transaction(bt,"readwrite");await r.objectStore(bt).put(e,Os(n)),await r.done}catch(i){if(i instanceof oe)se.warn(i.message);else{const r=ce.create("idb-set",{originalErrorMessage:i?.message});se.warn(r.message)}}}function Os(n){return`${n.name}!${n.options.appId}`}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Vc=1024,Wc=30;class zc{constructor(e){this.container=e,this._heartbeatsCache=null;const i=this.container.getProvider("app").getImmediate();this._storage=new qc(i),this._heartbeatsCachePromise=this._storage.read().then(r=>(this._heartbeatsCache=r,r))}async triggerHeartbeat(){try{const i=this.container.getProvider("platform-logger").getImmediate().getPlatformInfoString(),r=Br();if(this._heartbeatsCache?.heartbeats==null&&(this._heartbeatsCache=await this._heartbeatsCachePromise,this._heartbeatsCache?.heartbeats==null)||this._heartbeatsCache.lastSentHeartbeatDate===r||this._heartbeatsCache.heartbeats.some(o=>o.date===r))return;if(this._heartbeatsCache.heartbeats.push({date:r,agent:i}),this._heartbeatsCache.heartbeats.length>Wc){const o=Kc(this._heartbeatsCache.heartbeats);this._heartbeatsCache.heartbeats.splice(o,1)}return this._storage.overwrite(this._heartbeatsCache)}catch(e){se.warn(e)}}async getHeartbeatsHeader(){try{if(this._heartbeatsCache===null&&await this._heartbeatsCachePromise,this._heartbeatsCache?.heartbeats==null||this._heartbeatsCache.heartbeats.length===0)return"";const e=Br(),{heartbeatsToSend:i,unsentEntries:r}=Gc(this._heartbeatsCache.heartbeats),o=tn(JSON.stringify({version:2,heartbeats:i}));return this._heartbeatsCache.lastSentHeartbeatDate=e,r.length>0?(this._heartbeatsCache.heartbeats=r,await this._storage.overwrite(this._heartbeatsCache)):(this._heartbeatsCache.heartbeats=[],this._storage.overwrite(this._heartbeatsCache)),o}catch(e){return se.warn(e),""}}}function Br(){return new Date().toISOString().substring(0,10)}function Gc(n,e=Vc){const i=[];let r=n.slice();for(const o of n){const c=i.find(l=>l.agent===o.agent);if(c){if(c.dates.push(o.date),Hr(i)>e){c.dates.pop();break}}else if(i.push({agent:o.agent,dates:[o.date]}),Hr(i)>e){i.pop();break}r=r.slice(1)}return{heartbeatsToSend:i,unsentEntries:r}}class qc{constructor(e){this.app=e,this._canUseIndexedDBPromise=this.runIndexedDBEnvironmentCheck()}async runIndexedDBEnvironmentCheck(){return ui()?fi().then(()=>!0).catch(()=>!1):!1}async read(){if(await this._canUseIndexedDBPromise){const i=await $c(this.app);return i?.heartbeats?i:{heartbeats:[]}}else return{heartbeats:[]}}async overwrite(e){if(await this._canUseIndexedDBPromise){const r=await this.read();return jr(this.app,{lastSentHeartbeatDate:e.lastSentHeartbeatDate??r.lastSentHeartbeatDate,heartbeats:e.heartbeats})}else return}async add(e){if(await this._canUseIndexedDBPromise){const r=await this.read();return jr(this.app,{lastSentHeartbeatDate:e.lastSentHeartbeatDate??r.lastSentHeartbeatDate,heartbeats:[...r.heartbeats,...e.heartbeats]})}else return}}function Hr(n){return tn(JSON.stringify({version:2,heartbeats:n})).length}function Kc(n){if(n.length===0)return-1;let e=0,i=n[0].date;for(let r=1;r<n.length;r++)n[r].date<i&&(i=n[r].date,e=r);return e}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Jc(n){fe(new re("platform-logger",e=>new sc(e),"PRIVATE")),fe(new re("heartbeat",e=>new zc(e),"PRIVATE")),ne(ii,xr,n),ne(ii,xr,"esm2020"),ne("fire-js","")}/**
 * @license
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const oi="firebase-js-sdk-policy",Yc=["https://www.googletagmanager.com/gtag/js","https://apis.google.com/js/api.js","https://www.google.com/recaptcha/api.js","https://www.google.com/recaptcha/enterprise.js"];let qt,Ds=!1;function Ns(n){if(!Yc.some(i=>n.startsWith(i)&&(n.length===i.length||n.charAt(i.length)==="?")))throw new TypeError(`Firebase: Refusing to load untrusted script URL: ${n}`);return n}function Xc(){if(qt===void 0){qt=null;const n=typeof window<"u"?window.trustedTypes:void 0;if(n?.createPolicy)try{qt=n.createPolicy(oi,{createScriptURL:Ns})}catch{Ds=!0}}return qt}function Ls(n,e){Ns(e);const i=Xc();if(i){n.src=i.createScriptURL(e);return}try{n.src=e}catch(r){throw Ds&&se.error(`Unable to load ${e} because this page requires Trusted Types for scripts but does not allow the "${oi}" Trusted Types policy. To fix this, add "${oi}" to the trusted-types directive of the page's Content-Security-Policy.`),r}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */Jc("");function Ms(){return{"dependent-sdk-initialized-before-auth":"Another Firebase SDK was initialized and is trying to use Auth before Auth is initialized. Please be sure to call `initializeAuth` or `getAuth` before starting any other Firebase SDK."}}const Qc=Ms,Us=new qe("auth","Firebase",Ms());/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const rn=new pi("@firebase/auth");function Yt(n,...e){rn.logLevel<=k.WARN&&rn.warn(`Auth (${Ct}): ${n}`,...e)}function Xt(n,...e){rn.logLevel<=k.ERROR&&rn.error(`Auth (${Ct}): ${n}`,...e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Y(n,...e){throw mi(n,...e)}function Q(n,...e){return mi(n,...e)}function pn(n,e,i){const r={...Qc(),[e]:i};return new qe("auth","Firebase",r).create(e,{appName:n.name})}function ue(n){return pn(n,"operation-not-supported-in-this-environment","Operations that alter the current user are not supported in conjunction with FirebaseServerApp")}function Zc(n,e,i){const r=i;if(!(e instanceof r))throw r.name!==e.constructor.name&&Y(n,"argument-error"),pn(n,"argument-error",`Type of ${e.constructor.name} does not match expected instance.Did you pass a reference from a different Auth SDK?`)}function mi(n,...e){if(typeof n!="string"){const i=e[0],r=[...e.slice(1)];return r[0]&&(r[0].appName=n.name),n._errorFactory.create(i,...r)}return Us.create(n,...e)}function A(n,e,...i){if(!n)throw mi(e,...i)}function le(n){const e="INTERNAL ASSERTION FAILED: "+n;throw Xt(e),new Error(e)}function de(n,e){n||le(e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ai(){return typeof self<"u"&&self.location?.href||""}function el(){return $r()==="http:"||$r()==="https:"}function $r(){return typeof self<"u"&&self.location?.protocol||null}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function tl(){return typeof navigator<"u"&&navigator&&"onLine"in navigator&&typeof navigator.onLine=="boolean"&&(el()||hi()||"connection"in navigator)?navigator.onLine:!0}function nl(){if(typeof navigator>"u")return null;const n=navigator;return n.languages&&n.languages[0]||n.language||null}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Pt{constructor(e,i){this.shortDelay=e,this.longDelay=i,de(i>e,"Short delay should be less than long delay!"),this.isMobile=Sa()||Pa()}get(){return tl()?this.isMobile?this.longDelay:this.shortDelay:Math.min(5e3,this.shortDelay)}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function yi(n,e){de(n.emulator,"Emulator should always be set here");const{url:i}=n.emulator;return e?`${i}${e.startsWith("/")?e.slice(1):e}`:i}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class xs{static initialize(e,i,r){this.fetchImpl=e,i&&(this.headersImpl=i),r&&(this.responseImpl=r)}static fetch(){if(this.fetchImpl)return this.fetchImpl;if(typeof self<"u"&&"fetch"in self)return self.fetch;if(typeof globalThis<"u"&&globalThis.fetch)return globalThis.fetch;if(typeof fetch<"u")return fetch;le("Could not find fetch implementation, make sure you call FetchProvider.initialize() with an appropriate polyfill")}static headers(){if(this.headersImpl)return this.headersImpl;if(typeof self<"u"&&"Headers"in self)return self.Headers;if(typeof globalThis<"u"&&globalThis.Headers)return globalThis.Headers;if(typeof Headers<"u")return Headers;le("Could not find Headers implementation, make sure you call FetchProvider.initialize() with an appropriate polyfill")}static response(){if(this.responseImpl)return this.responseImpl;if(typeof self<"u"&&"Response"in self)return self.Response;if(typeof globalThis<"u"&&globalThis.Response)return globalThis.Response;if(typeof Response<"u")return Response;le("Could not find Response implementation, make sure you call FetchProvider.initialize() with an appropriate polyfill")}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const il={CREDENTIAL_MISMATCH:"custom-token-mismatch",MISSING_CUSTOM_TOKEN:"internal-error",INVALID_IDENTIFIER:"invalid-email",MISSING_CONTINUE_URI:"internal-error",INVALID_PASSWORD:"wrong-password",MISSING_PASSWORD:"missing-password",INVALID_LOGIN_CREDENTIALS:"invalid-credential",EMAIL_EXISTS:"email-already-in-use",PASSWORD_LOGIN_DISABLED:"operation-not-allowed",INVALID_IDP_RESPONSE:"invalid-credential",INVALID_PENDING_TOKEN:"invalid-credential",FEDERATED_USER_ID_ALREADY_LINKED:"credential-already-in-use",MISSING_REQ_TYPE:"internal-error",EMAIL_NOT_FOUND:"user-not-found",RESET_PASSWORD_EXCEED_LIMIT:"too-many-requests",EXPIRED_OOB_CODE:"expired-action-code",INVALID_OOB_CODE:"invalid-action-code",MISSING_OOB_CODE:"internal-error",CREDENTIAL_TOO_OLD_LOGIN_AGAIN:"requires-recent-login",INVALID_ID_TOKEN:"invalid-user-token",TOKEN_EXPIRED:"user-token-expired",USER_NOT_FOUND:"user-token-expired",TOO_MANY_ATTEMPTS_TRY_LATER:"too-many-requests",PASSWORD_DOES_NOT_MEET_REQUIREMENTS:"password-does-not-meet-requirements",INVALID_CODE:"invalid-verification-code",INVALID_SESSION_INFO:"invalid-verification-id",INVALID_TEMPORARY_PROOF:"invalid-credential",MISSING_SESSION_INFO:"missing-verification-id",SESSION_EXPIRED:"code-expired",MISSING_ANDROID_PACKAGE_NAME:"missing-android-pkg-name",UNAUTHORIZED_DOMAIN:"unauthorized-continue-uri",INVALID_OAUTH_CLIENT_ID:"invalid-oauth-client-id",ADMIN_ONLY_OPERATION:"admin-restricted-operation",INVALID_MFA_PENDING_CREDENTIAL:"invalid-multi-factor-session",MFA_ENROLLMENT_NOT_FOUND:"multi-factor-info-not-found",MISSING_MFA_ENROLLMENT_ID:"missing-multi-factor-info",MISSING_MFA_PENDING_CREDENTIAL:"missing-multi-factor-session",SECOND_FACTOR_EXISTS:"second-factor-already-in-use",SECOND_FACTOR_LIMIT_EXCEEDED:"maximum-second-factor-count-exceeded",BLOCKING_FUNCTION_ERROR_RESPONSE:"internal-error",RECAPTCHA_NOT_ENABLED:"recaptcha-not-enabled",MISSING_RECAPTCHA_TOKEN:"missing-recaptcha-token",INVALID_RECAPTCHA_TOKEN:"invalid-recaptcha-token",INVALID_RECAPTCHA_ACTION:"invalid-recaptcha-action",MISSING_CLIENT_TYPE:"missing-client-type",MISSING_RECAPTCHA_VERSION:"missing-recaptcha-version",INVALID_RECAPTCHA_VERSION:"invalid-recaptcha-version",INVALID_REQ_TYPE:"invalid-req-type"};/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const rl=["/v1/accounts:signInWithCustomToken","/v1/accounts:signInWithEmailLink","/v1/accounts:signInWithIdp","/v1/accounts:signInWithPassword","/v1/accounts:signInWithPhoneNumber","/v1/token"],sl=new Pt(3e4,6e4);function pe(n,e){return n.tenantId&&!e.tenantId?{...e,tenantId:n.tenantId}:e}async function ae(n,e,i,r,o={}){return Fs(n,o,async()=>{let c={},l={};r&&(e==="GET"?l=r:c={body:JSON.stringify(r)});const y=At({...l,key:n.config.apiKey}).slice(1),_=await n._getAdditionalHeaders();_["Content-Type"]="application/json",n.languageCode&&(_["X-Firebase-Locale"]=n.languageCode);const E={method:e,headers:_,...c};return Ca()||(E.referrerPolicy="strict-origin-when-cross-origin"),n.emulatorConfig&&di(n.emulatorConfig.host)&&(E.credentials="include"),xs.fetch()(await js(n,n.config.apiHost,i,y),E)})}async function Fs(n,e,i){n._canInitEmulator=!1;const r={...il,...e};try{const o=new al(n),c=await Promise.race([i(),o.promise]);o.clearNetworkTimeout();const l=await c.json();if("needConfirmation"in l)throw Kt(n,"account-exists-with-different-credential",l);if(c.ok&&!("errorMessage"in l))return l;{const y=c.ok?l.errorMessage:l.error.message,[_,E]=y.split(" : ");if(_==="FEDERATED_USER_ID_ALREADY_LINKED")throw Kt(n,"credential-already-in-use",l);if(_==="EMAIL_EXISTS")throw Kt(n,"email-already-in-use",l);if(_==="USER_DISABLED")throw Kt(n,"user-disabled",l);const S=r[_]||_.toLowerCase().replace(/[_\s]+/g,"-");if(E)throw pn(n,S,E);Y(n,S)}}catch(o){if(o instanceof oe)throw o;Y(n,"network-request-failed",{message:String(o)})}}async function Rt(n,e,i,r,o={}){const c=await ae(n,e,i,r,o);return"mfaPendingCredential"in c&&Y(n,"multi-factor-auth-required",{_serverResponse:c}),c}async function js(n,e,i,r){const o=`${e}${i}?${r}`,c=n,l=c.config.emulator?yi(n.config,o):`${n.config.apiScheme}://${o}`;return rl.includes(i)&&(await c._persistenceManagerAvailable,c._getPersistenceType()==="COOKIE")?c._getPersistence()._getFinalTarget(l).toString():l}function ol(n){switch(n){case"ENFORCE":return"ENFORCE";case"AUDIT":return"AUDIT";case"OFF":return"OFF";default:return"ENFORCEMENT_STATE_UNSPECIFIED"}}class al{clearNetworkTimeout(){clearTimeout(this.timer)}constructor(e){this.auth=e,this.timer=null,this.promise=new Promise((i,r)=>{this.timer=setTimeout(()=>r(Q(this.auth,"network-request-failed")),sl.get())})}}function Kt(n,e,i){const r={appName:n.name};i.email&&(r.email=i.email),i.phoneNumber&&(r.phoneNumber=i.phoneNumber);const o=Q(n,e,r);return o.customData._tokenResponse=i,o}function Vr(n){return n!==void 0&&n.enterprise!==void 0}class cl{constructor(e){if(this.siteKey="",this.recaptchaEnforcementState=[],e.recaptchaKey===void 0)throw new Error("recaptchaKey undefined");this.siteKey=e.recaptchaKey.split("/")[3],this.recaptchaEnforcementState=e.recaptchaEnforcementState}getProviderEnforcementState(e){if(!this.recaptchaEnforcementState||this.recaptchaEnforcementState.length===0)return null;for(const i of this.recaptchaEnforcementState)if(i.provider&&i.provider===e)return ol(i.enforcementState);return null}isProviderEnabled(e){return this.getProviderEnforcementState(e)==="ENFORCE"||this.getProviderEnforcementState(e)==="AUDIT"}isAnyProviderEnabled(){return this.isProviderEnabled("EMAIL_PASSWORD_PROVIDER")||this.isProviderEnabled("PHONE_PROVIDER")}}async function ll(n,e){return ae(n,"GET","/v2/recaptchaConfig",pe(n,e))}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function hl(n,e){return ae(n,"POST","/v1/accounts:delete",e)}async function sn(n,e){return ae(n,"POST","/v1/accounts:lookup",e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Et(n){if(n)try{const e=new Date(Number(n));if(!isNaN(e.getTime()))return e.toUTCString()}catch{}}async function ul(n,e=!1){const i=G(n),r=await i.getIdToken(e),o=wi(r);A(o&&o.exp&&o.auth_time&&o.iat,i.auth,"internal-error");const c=typeof o.firebase=="object"?o.firebase:void 0,l=c?.sign_in_provider;return{claims:o,token:r,authTime:Et(Yn(o.auth_time)),issuedAtTime:Et(Yn(o.iat)),expirationTime:Et(Yn(o.exp)),signInProvider:l||null,signInSecondFactor:c?.sign_in_second_factor||null}}function Yn(n){return Number(n)*1e3}function wi(n){const[e,i,r]=n.split(".");if(e===void 0||i===void 0||r===void 0)return Xt("JWT malformed, contained fewer than 3 sections"),null;try{const o=_s(i);return o?JSON.parse(o):(Xt("Failed to decode base64 JWT payload"),null)}catch(o){return Xt("Caught error parsing JWT payload as JSON",o?.toString()),null}}function Wr(n){const e=wi(n);return A(e,"internal-error"),A(typeof e.exp<"u","internal-error"),A(typeof e.iat<"u","internal-error"),Number(e.exp)-Number(e.iat)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function tt(n,e,i=!1){if(i)return e;try{return await e}catch(r){throw Bs(r)&&n.auth.currentUser===n&&await n.auth.signOut(),r}}function Bs(n){return n instanceof oe?n.code==="auth/user-disabled"||n.code==="auth/user-token-expired":!1}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class fl{constructor(e){this.user=e,this.isRunning=!1,this.timerId=null,this.errorBackoff=3e4}_start(){this.isRunning||(this.isRunning=!0,this.schedule())}_stop(){this.isRunning&&(this.isRunning=!1,this.timerId!==null&&clearTimeout(this.timerId))}getInterval(e){if(e){const i=this.errorBackoff;return this.errorBackoff=Math.min(this.errorBackoff*2,96e4),i}else{this.errorBackoff=3e4;const r=(this.user.stsTokenManager.expirationTime??0)-Date.now()-3e5;return Math.max(0,r)}}schedule(e=!1){if(!this.isRunning)return;const i=this.getInterval(e);this.timerId=setTimeout(async()=>{await this.iteration()},i)}async iteration(){try{await this.user.getIdToken(!0)}catch(e){e?.code==="auth/network-request-failed"&&this.schedule(!0);return}this.schedule()}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class ci{constructor(e,i){this.createdAt=e,this.lastLoginAt=i,this._initializeTime()}_initializeTime(){this.lastSignInTime=Et(this.lastLoginAt),this.creationTime=Et(this.createdAt)}_copy(e){this.createdAt=e.createdAt,this.lastLoginAt=e.lastLoginAt,this._initializeTime()}toJSON(){return{createdAt:this.createdAt,lastLoginAt:this.lastLoginAt}}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function on(n){const e=n.auth,i=await n.getIdToken(),r=await tt(n,sn(e,{idToken:i}));A(r?.users.length,e,"internal-error");const o=r.users[0];n._notifyReloadListener(o);const c=o.providerUserInfo?.length?Hs(o.providerUserInfo):[],l=pl(n.providerData,c),y=n.isAnonymous,_=!(n.email&&o.passwordHash)&&!l?.length,E=y?_:!1,S={uid:o.localId,displayName:o.displayName||null,photoURL:o.photoUrl||null,email:o.email||null,emailVerified:o.emailVerified||!1,phoneNumber:o.phoneNumber||null,tenantId:o.tenantId||null,providerData:l,metadata:new ci(o.createdAt,o.lastLoginAt),isAnonymous:E};Object.assign(n,S)}async function dl(n){const e=G(n);await on(e),await e.auth._persistUserIfCurrent(e),e.auth._notifyListenersIfCurrent(e)}function pl(n,e){return[...n.filter(r=>!e.some(o=>o.providerId===r.providerId)),...e]}function Hs(n){return n.map(({providerId:e,...i})=>({providerId:e,uid:i.rawId||"",displayName:i.displayName||null,email:i.email||null,phoneNumber:i.phoneNumber||null,photoURL:i.photoUrl||null}))}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function gl(n,e){const i=await Fs(n,{},async()=>{const r=At({grant_type:"refresh_token",refresh_token:e}).slice(1),{tokenApiHost:o,apiKey:c}=n.config,l=await js(n,o,"/v1/token",`key=${c}`),y=await n._getAdditionalHeaders();y["Content-Type"]="application/x-www-form-urlencoded";const _={method:"POST",headers:y,body:r};return n.emulatorConfig&&di(n.emulatorConfig.host)&&(_.credentials="include"),xs.fetch()(l,_)});return{accessToken:i.access_token,expiresIn:i.expires_in,refreshToken:i.refresh_token}}async function ml(n,e){return ae(n,"POST","/v2/accounts:revokeToken",pe(n,e))}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Qe{constructor(){this.refreshToken=null,this.accessToken=null,this.expirationTime=null}get isExpired(){return!this.expirationTime||Date.now()>this.expirationTime-3e5}updateFromServerResponse(e){A(e.idToken,"internal-error"),A(typeof e.idToken<"u","internal-error"),A(typeof e.refreshToken<"u","internal-error");const i="expiresIn"in e&&typeof e.expiresIn<"u"?Number(e.expiresIn):Wr(e.idToken);this.updateTokensAndExpiration(e.idToken,e.refreshToken,i)}updateFromIdToken(e){A(e.length!==0,"internal-error");const i=Wr(e);this.updateTokensAndExpiration(e,null,i)}async getToken(e,i=!1){return!i&&this.accessToken&&!this.isExpired?this.accessToken:(A(this.refreshToken,e,"user-token-expired"),this.refreshToken?(await this.refresh(e,this.refreshToken),this.accessToken):null)}clearRefreshToken(){this.refreshToken=null}async refresh(e,i){const{accessToken:r,refreshToken:o,expiresIn:c}=await gl(e,i);this.updateTokensAndExpiration(r,o,Number(c))}updateTokensAndExpiration(e,i,r){this.refreshToken=i||null,this.accessToken=e||null,this.expirationTime=Date.now()+r*1e3}static fromJSON(e,i){const{refreshToken:r,accessToken:o,expirationTime:c}=i,l=new Qe;return r&&(A(typeof r=="string","internal-error",{appName:e}),l.refreshToken=r),o&&(A(typeof o=="string","internal-error",{appName:e}),l.accessToken=o),c&&(A(typeof c=="number","internal-error",{appName:e}),l.expirationTime=c),l}toJSON(){return{refreshToken:this.refreshToken,accessToken:this.accessToken,expirationTime:this.expirationTime}}_assign(e){this.accessToken=e.accessToken,this.refreshToken=e.refreshToken,this.expirationTime=e.expirationTime}_clone(){return Object.assign(new Qe,this.toJSON())}_performRefresh(){return le("not implemented")}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Se(n,e){A(typeof n=="string"||typeof n>"u","internal-error",{appName:e})}class X{constructor({uid:e,auth:i,stsTokenManager:r,...o}){this.providerId="firebase",this.proactiveRefresh=new fl(this),this.reloadUserInfo=null,this.reloadListener=null,this.uid=e,this.auth=i,this.stsTokenManager=r,this.accessToken=r.accessToken,this.displayName=o.displayName||null,this.email=o.email||null,this.emailVerified=o.emailVerified||!1,this.phoneNumber=o.phoneNumber||null,this.photoURL=o.photoURL||null,this.isAnonymous=o.isAnonymous||!1,this.tenantId=o.tenantId||null,this.providerData=o.providerData?[...o.providerData]:[],this.metadata=new ci(o.createdAt||void 0,o.lastLoginAt||void 0)}async getIdToken(e){const i=await tt(this,this.stsTokenManager.getToken(this.auth,e));return A(i,this.auth,"internal-error"),this.accessToken!==i&&(this.accessToken=i,await this.auth._persistUserIfCurrent(this),this.auth._notifyListenersIfCurrent(this)),i}getIdTokenResult(e){return ul(this,e)}reload(){return dl(this)}_assign(e){this!==e&&(A(this.uid===e.uid,this.auth,"internal-error"),this.displayName=e.displayName,this.photoURL=e.photoURL,this.email=e.email,this.emailVerified=e.emailVerified,this.phoneNumber=e.phoneNumber,this.isAnonymous=e.isAnonymous,this.tenantId=e.tenantId,this.providerData=e.providerData.map(i=>({...i})),this.metadata._copy(e.metadata),this.stsTokenManager._assign(e.stsTokenManager))}_clone(e){const i=new X({...this,auth:e,stsTokenManager:this.stsTokenManager._clone()});return i.metadata._copy(this.metadata),i}_onReload(e){A(!this.reloadListener,this.auth,"internal-error"),this.reloadListener=e,this.reloadUserInfo&&(this._notifyReloadListener(this.reloadUserInfo),this.reloadUserInfo=null)}_notifyReloadListener(e){this.reloadListener?this.reloadListener(e):this.reloadUserInfo=e}_startProactiveRefresh(){this.proactiveRefresh._start()}_stopProactiveRefresh(){this.proactiveRefresh._stop()}async _updateTokensIfNecessary(e,i=!1){let r=!1;e.idToken&&e.idToken!==this.stsTokenManager.accessToken&&(this.stsTokenManager.updateFromServerResponse(e),r=!0),i&&await on(this),await this.auth._persistUserIfCurrent(this),r&&this.auth._notifyListenersIfCurrent(this)}async delete(){if(K(this.auth.app))return Promise.reject(ue(this.auth));const e=await this.getIdToken();return await tt(this,hl(this.auth,{idToken:e})),this.stsTokenManager.clearRefreshToken(),this.auth.signOut()}toJSON(){return{uid:this.uid,email:this.email||void 0,emailVerified:this.emailVerified,displayName:this.displayName||void 0,isAnonymous:this.isAnonymous,photoURL:this.photoURL||void 0,phoneNumber:this.phoneNumber||void 0,tenantId:this.tenantId||void 0,providerData:this.providerData.map(e=>({...e})),stsTokenManager:this.stsTokenManager.toJSON(),_redirectEventId:this._redirectEventId,...this.metadata.toJSON(),apiKey:this.auth.config.apiKey,appName:this.auth.name}}get refreshToken(){return this.stsTokenManager.refreshToken||""}static _fromJSON(e,i){const r=i.displayName??void 0,o=i.email??void 0,c=i.phoneNumber??void 0,l=i.photoURL??void 0,y=i.tenantId??void 0,_=i._redirectEventId??void 0,E=i.createdAt??void 0,S=i.lastLoginAt??void 0,{uid:b,emailVerified:C,isAnonymous:N,providerData:D,stsTokenManager:U}=i;A(b&&U,e,"internal-error");const M=Qe.fromJSON(this.name,U);A(typeof b=="string",e,"internal-error"),Se(r,e.name),Se(o,e.name),A(typeof C=="boolean",e,"internal-error"),A(typeof N=="boolean",e,"internal-error"),Se(c,e.name),Se(l,e.name),Se(y,e.name),Se(_,e.name),Se(E,e.name),Se(S,e.name);const Z=new X({uid:b,auth:e,email:o,emailVerified:C,displayName:r,isAnonymous:N,photoURL:l,phoneNumber:c,tenantId:y,stsTokenManager:M,createdAt:E,lastLoginAt:S});return D&&Array.isArray(D)&&(Z.providerData=D.map(me=>({...me}))),_&&(Z._redirectEventId=_),Z}static async _fromIdTokenResponse(e,i,r=!1){const o=new Qe;o.updateFromServerResponse(i);const c=new X({uid:i.localId,auth:e,stsTokenManager:o,isAnonymous:r});return await on(c),c}static async _fromGetAccountInfoResponse(e,i,r){const o=i.users[0];A(o.localId!==void 0,"internal-error");const c=o.providerUserInfo!==void 0?Hs(o.providerUserInfo):[],l=!(o.email&&o.passwordHash)&&!c?.length,y=new Qe;y.updateFromIdToken(r);const _=new X({uid:o.localId,auth:e,stsTokenManager:y,isAnonymous:l}),E={uid:o.localId,displayName:o.displayName||null,photoURL:o.photoUrl||null,email:o.email||null,emailVerified:o.emailVerified||!1,phoneNumber:o.phoneNumber||null,tenantId:o.tenantId||null,providerData:c,metadata:new ci(o.createdAt,o.lastLoginAt),isAnonymous:!(o.email&&o.passwordHash)&&!c?.length};return Object.assign(_,E),_}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const zr=new Map;function he(n){de(n instanceof Function,"Expected a class definition");let e=zr.get(n);return e?(de(e instanceof n,"Instance stored in cache mismatched with class"),e):(e=new n,zr.set(n,e),e)}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class $s{constructor(){this.type="NONE",this.storage={}}async _isAvailable(){return!0}async _set(e,i){this.storage[e]=i}async _get(e){const i=this.storage[e];return i===void 0?null:i}async _remove(e){delete this.storage[e]}_addListener(e,i){}_removeListener(e,i){}}$s.type="NONE";const Gr=$s;/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Qt(n,e,i){return`firebase:${n}:${e}:${i}`}class He{constructor(e,i,r){this.persistence=e,this.auth=i,this.userKey=r;const{config:o,name:c}=this.auth;this.fullUserKey=Qt(this.userKey,o.apiKey,c),this.fullPersistenceKey=Qt("persistence",o.apiKey,c),this.boundEventHandler=i._onStorageEvent.bind(i);try{this.persistence._addListener(this.fullUserKey,this.boundEventHandler)}catch{}}setCurrentUser(e){return this.persistence._set(this.fullUserKey,e.toJSON())}async getCurrentUser(){const e=await this.persistence._get(this.fullUserKey);if(!e)return null;if(typeof e=="string"){const i=await sn(this.auth,{idToken:e}).catch(()=>{});return i?X._fromGetAccountInfoResponse(this.auth,i,e):null}return X._fromJSON(this.auth,e)}removeCurrentUser(){return this.persistence._remove(this.fullUserKey)}savePersistenceForRedirect(){return this.persistence._set(this.fullPersistenceKey,this.persistence.type)}async setPersistence(e){if(this.persistence===e)return;const i=await this.getCurrentUser();if(await this.removeCurrentUser(),this.persistence=e,i)return this.setCurrentUser(i)}delete(){try{this.persistence._removeListener(this.fullUserKey,this.boundEventHandler)}catch{}}static async create(e,i,r="authUser"){if(!i.length)return new He(he(Gr),e,r);const o=Qt(r,e.config.apiKey,e.name);let c=null,l=null;const y=new Set;for(const C of i){let N=null;try{N=await C._get(o)}catch{y.add(C);continue}try{if(N){let D;if(typeof N=="string"){const U=await sn(e,{idToken:N}).catch(()=>{});if(!U)break;D=await X._fromGetAccountInfoResponse(e,U,N)}else D=X._fromJSON(e,N);c=D,l=C;break}}catch{}}const _=(await Promise.all(i.map(async C=>{try{if(await C._isAvailable())return C;C._lastProbeTimedOut&&y.add(C)}catch{return}}))).filter(C=>C);let E=_[0]||he(Gr),S=null;l&&c&&(l!==E&&(S=c),E=l);const b=_.filter(C=>C._shouldAllowMigration);return!E._shouldAllowMigration||!b.length?new He(E,e,r):(E=b[0],S&&await E._set(o,S.toJSON()),await Promise.all(i.map(async C=>{if(C!==E&&!y.has(C))try{await C._remove(o)}catch{}})),new He(E,e,r))}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function qr(n){const e=n.toLowerCase();if(e.includes("opera/")||e.includes("opr/")||e.includes("opios/"))return"Opera";if(Gs(e))return"IEMobile";if(e.includes("msie")||e.includes("trident/"))return"IE";if(e.includes("edge/"))return"Edge";if(Vs(e))return"Firefox";if(e.includes("silk/"))return"Silk";if(Ks(e))return"Blackberry";if(Js(e))return"Webos";if(Ws(e))return"Safari";if((e.includes("chrome/")||zs(e))&&!e.includes("edge/"))return"Chrome";if(qs(e))return"Android";{const i=/([a-zA-Z\d\.]+)\/[a-zA-Z\d\.]*$/,r=n.match(i);if(r?.length===2)return r[1]}return"Other"}function Vs(n=$()){return/firefox\//i.test(n)}function Ws(n=$()){const e=n.toLowerCase();return e.includes("safari/")&&!e.includes("chrome/")&&!e.includes("crios/")&&!e.includes("android")}function zs(n=$()){return/crios\//i.test(n)}function Gs(n=$()){return/iemobile/i.test(n)}function qs(n=$()){return/android/i.test(n)}function Ks(n=$()){return/blackberry/i.test(n)}function Js(n=$()){return/webos/i.test(n)}function Ii(n=$()){return/iphone|ipad|ipod/i.test(n)||/macintosh/i.test(n)&&/mobile/i.test(n)}function yl(n=$()){return Ii(n)&&!!window.navigator?.standalone}function wl(){return Ra()&&document.documentMode===10}function Ys(n=$()){return Ii(n)||qs(n)||Js(n)||Ks(n)||/windows phone/i.test(n)||Gs(n)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Xs(n,e=[]){let i;switch(n){case"Browser":i=qr($());break;case"Worker":i=`${qr($())}-${n}`;break;default:i=n}const r=e.length?e.join(","):"FirebaseCore-web";return`${i}/JsCore/${Ct}/${r}`}/**
 * @license
 * Copyright 2022 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Il{constructor(e){this.auth=e,this.queue=[]}pushCallback(e,i){const r=c=>new Promise((l,y)=>{try{const _=e(c);l(_)}catch(_){y(_)}});r.onAbort=i,this.queue.push(r);const o=this.queue.length-1;return()=>{this.queue[o]=()=>Promise.resolve()}}async runMiddleware(e){if(this.auth.currentUser===e)return;const i=[];try{for(const r of this.queue)await r(e),r.onAbort&&i.push(r.onAbort)}catch(r){i.reverse();for(const o of i)try{o()}catch{}throw this.auth._errorFactory.create("login-blocked",{originalMessage:r?.message})}}}/**
 * @license
 * Copyright 2023 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function _l(n,e={}){return ae(n,"GET","/v2/passwordPolicy",pe(n,e))}/**
 * @license
 * Copyright 2023 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const vl=6;class El{constructor(e){const i=e.customStrengthOptions;this.customStrengthOptions={},this.customStrengthOptions.minPasswordLength=i.minPasswordLength??vl,i.maxPasswordLength&&(this.customStrengthOptions.maxPasswordLength=i.maxPasswordLength),i.containsLowercaseCharacter!==void 0&&(this.customStrengthOptions.containsLowercaseLetter=i.containsLowercaseCharacter),i.containsUppercaseCharacter!==void 0&&(this.customStrengthOptions.containsUppercaseLetter=i.containsUppercaseCharacter),i.containsNumericCharacter!==void 0&&(this.customStrengthOptions.containsNumericCharacter=i.containsNumericCharacter),i.containsNonAlphanumericCharacter!==void 0&&(this.customStrengthOptions.containsNonAlphanumericCharacter=i.containsNonAlphanumericCharacter),this.enforcementState=e.enforcementState,this.enforcementState==="ENFORCEMENT_STATE_UNSPECIFIED"&&(this.enforcementState="OFF"),this.allowedNonAlphanumericCharacters=e.allowedNonAlphanumericCharacters?.join("")??"",this.forceUpgradeOnSignin=e.forceUpgradeOnSignin??!1,this.schemaVersion=e.schemaVersion}validatePassword(e){const i={isValid:!0,passwordPolicy:this};return this.validatePasswordLengthOptions(e,i),this.validatePasswordCharacterOptions(e,i),i.isValid&&(i.isValid=i.meetsMinPasswordLength??!0),i.isValid&&(i.isValid=i.meetsMaxPasswordLength??!0),i.isValid&&(i.isValid=i.containsLowercaseLetter??!0),i.isValid&&(i.isValid=i.containsUppercaseLetter??!0),i.isValid&&(i.isValid=i.containsNumericCharacter??!0),i.isValid&&(i.isValid=i.containsNonAlphanumericCharacter??!0),i}validatePasswordLengthOptions(e,i){const r=this.customStrengthOptions.minPasswordLength,o=this.customStrengthOptions.maxPasswordLength;r&&(i.meetsMinPasswordLength=e.length>=r),o&&(i.meetsMaxPasswordLength=e.length<=o)}validatePasswordCharacterOptions(e,i){this.updatePasswordCharacterOptionsStatuses(i,!1,!1,!1,!1);let r;for(let o=0;o<e.length;o++)r=e.charAt(o),this.updatePasswordCharacterOptionsStatuses(i,r>="a"&&r<="z",r>="A"&&r<="Z",r>="0"&&r<="9",this.allowedNonAlphanumericCharacters.includes(r))}updatePasswordCharacterOptionsStatuses(e,i,r,o,c){this.customStrengthOptions.containsLowercaseLetter&&(e.containsLowercaseLetter||(e.containsLowercaseLetter=i)),this.customStrengthOptions.containsUppercaseLetter&&(e.containsUppercaseLetter||(e.containsUppercaseLetter=r)),this.customStrengthOptions.containsNumericCharacter&&(e.containsNumericCharacter||(e.containsNumericCharacter=o)),this.customStrengthOptions.containsNonAlphanumericCharacter&&(e.containsNonAlphanumericCharacter||(e.containsNonAlphanumericCharacter=c))}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Tl{constructor(e,i,r,o){this.app=e,this.heartbeatServiceProvider=i,this.appCheckServiceProvider=r,this.config=o,this.currentUser=null,this.emulatorConfig=null,this.operations=Promise.resolve(),this.authStateSubscription=new Kr(this),this.idTokenSubscription=new Kr(this),this.beforeStateQueue=new Il(this),this.redirectUser=null,this.isProactiveRefreshEnabled=!1,this.EXPECTED_PASSWORD_POLICY_SCHEMA_VERSION=1,this._canInitEmulator=!0,this._isInitialized=!1,this._deleted=!1,this._initializationPromise=null,this._popupRedirectResolver=null,this._errorFactory=Us,this._agentRecaptchaConfig=null,this._tenantRecaptchaConfigs={},this._projectPasswordPolicy=null,this._tenantPasswordPolicies={},this._resolvePersistenceManagerAvailable=void 0,this.lastNotifiedUid=void 0,this.languageCode=null,this.tenantId=null,this.settings={appVerificationDisabledForTesting:!1},this.frameworks=[],this.name=e.name,this.clientVersion=o.sdkClientVersion,this._persistenceManagerAvailable=new Promise(c=>this._resolvePersistenceManagerAvailable=c)}_initializeWithPersistence(e,i){return i&&(this._popupRedirectResolver=he(i)),this._initializationPromise=this.queue(async()=>{if(!this._deleted){try{this.persistenceManager=await He.create(this,e)}catch(r){Yt(`Failed to initialize persistence: ${r}`),this.persistenceManager=await He.create(this,[])}finally{this._resolvePersistenceManagerAvailable?.()}if(!this._deleted){if(this._popupRedirectResolver?._shouldInitProactively)try{await this._popupRedirectResolver._initialize(this)}catch{}try{await this.initializeCurrentUser(i)}catch(r){Yt(`Failed to initialize current user: ${r}`)}this.lastNotifiedUid=this.currentUser?.uid||null,!this._deleted&&(this._isInitialized=!0)}}}),this._initializationPromise}async _onStorageEvent(){if(this._deleted)return;const e=await this.assertedPersistence.getCurrentUser();if(!(!this.currentUser&&!e)){if(this.currentUser&&e&&this.currentUser.uid===e.uid){this._currentUser._assign(e),await this.currentUser.getIdToken();return}await this._updateCurrentUser(e,!0)}}async initializeCurrentUserFromIdToken(e){try{const i=await sn(this,{idToken:e}),r=await X._fromGetAccountInfoResponse(this,i,e);await this.directlySetCurrentUser(r)}catch(i){console.warn("FirebaseServerApp could not login user with provided authIdToken: ",i),await this.directlySetCurrentUser(null)}}async initializeCurrentUser(e){if(K(this.app)){const c=this.app.settings.authIdToken;return c?new Promise(l=>{setTimeout(()=>this.initializeCurrentUserFromIdToken(c).then(l,l))}):this.directlySetCurrentUser(null)}const i=await this.assertedPersistence.getCurrentUser();let r=i,o=!1;if(e&&this.config.authDomain){await this.getOrInitRedirectPersistenceManager();const c=this.redirectUser?._redirectEventId,l=r?._redirectEventId,y=await this.tryRedirectSignIn(e);(!c||c===l)&&y?.user&&(r=y.user,o=!0)}if(!r)return this.directlySetCurrentUser(null);if(!r._redirectEventId){if(o)try{await this.beforeStateQueue.runMiddleware(r)}catch(c){r=i,this._popupRedirectResolver._overrideRedirectResult(this,()=>Promise.reject(c))}return r?this.reloadAndSetCurrentUserOrClear(r):this.directlySetCurrentUser(null)}return A(this._popupRedirectResolver,this,"argument-error"),await this.getOrInitRedirectPersistenceManager(),this.redirectUser&&this.redirectUser._redirectEventId===r._redirectEventId?this.directlySetCurrentUser(r):this.reloadAndSetCurrentUserOrClear(r)}async tryRedirectSignIn(e){let i=null;try{i=await this._popupRedirectResolver._completeRedirectFn(this,e,!0)}catch{await this._setRedirectUser(null)}return i}async reloadAndSetCurrentUserOrClear(e){try{await on(e)}catch(i){if(Bs(i))return this.directlySetCurrentUser(null)}return this.directlySetCurrentUser(e)}useDeviceLanguage(){this.languageCode=nl()}async _delete(){this._deleted=!0}async updateCurrentUser(e){if(K(this.app))return Promise.reject(ue(this));const i=e?G(e):null;return i&&A(i.auth.config.apiKey===this.config.apiKey,this,"invalid-user-token"),this._updateCurrentUser(i&&i._clone(this))}async _updateCurrentUser(e,i=!1){if(!this._deleted)return e&&A(this.tenantId===e.tenantId,this,"tenant-id-mismatch"),i||await this.beforeStateQueue.runMiddleware(e),this.queue(async()=>{await this.directlySetCurrentUser(e),this.notifyAuthListeners()})}async signOut(){return K(this.app)?Promise.reject(ue(this)):(await this.beforeStateQueue.runMiddleware(null),(this.redirectPersistenceManager||this._popupRedirectResolver)&&await this._setRedirectUser(null),this._updateCurrentUser(null,!0))}setPersistence(e){return K(this.app)?Promise.reject(ue(this)):this.queue(async()=>{await this.assertedPersistence.setPersistence(he(e))})}_getRecaptchaConfig(){return this.tenantId==null?this._agentRecaptchaConfig:this._tenantRecaptchaConfigs[this.tenantId]}async validatePassword(e){this._getPasswordPolicyInternal()||await this._updatePasswordPolicy();const i=this._getPasswordPolicyInternal();return i.schemaVersion!==this.EXPECTED_PASSWORD_POLICY_SCHEMA_VERSION?Promise.reject(this._errorFactory.create("unsupported-password-policy-schema-version",{})):i.validatePassword(e)}_getPasswordPolicyInternal(){return this.tenantId===null?this._projectPasswordPolicy:this._tenantPasswordPolicies[this.tenantId]}async _updatePasswordPolicy(){const e=await _l(this),i=new El(e);this.tenantId===null?this._projectPasswordPolicy=i:this._tenantPasswordPolicies[this.tenantId]=i}_getPersistenceType(){return this.assertedPersistence.persistence.type}_getPersistence(){return this.assertedPersistence.persistence}_updateErrorMap(e){this._errorFactory=new qe("auth","Firebase",e())}onAuthStateChanged(e,i,r){return this.registerStateListener(this.authStateSubscription,e,i,r)}beforeAuthStateChanged(e,i){return this.beforeStateQueue.pushCallback(e,i)}onIdTokenChanged(e,i,r){return this.registerStateListener(this.idTokenSubscription,e,i,r)}authStateReady(){return new Promise((e,i)=>{if(this.currentUser)e();else{const r=this.onAuthStateChanged(()=>{r(),e()},i)}})}async revokeAccessToken(e){if(this.currentUser){const i=await this.currentUser.getIdToken(),r={providerId:"apple.com",tokenType:"ACCESS_TOKEN",token:e,idToken:i};this.tenantId!=null&&(r.tenantId=this.tenantId),await ml(this,r)}}toJSON(){return{apiKey:this.config.apiKey,authDomain:this.config.authDomain,appName:this.name,currentUser:this._currentUser?.toJSON()}}async _setRedirectUser(e,i){const r=await this.getOrInitRedirectPersistenceManager(i);return e===null?r.removeCurrentUser():r.setCurrentUser(e)}async getOrInitRedirectPersistenceManager(e){if(!this.redirectPersistenceManager){const i=e&&he(e)||this._popupRedirectResolver;A(i,this,"argument-error"),this.redirectPersistenceManager=await He.create(this,[he(i._redirectPersistence)],"redirectUser"),this.redirectUser=await this.redirectPersistenceManager.getCurrentUser()}return this.redirectPersistenceManager}async _redirectUserForId(e){return this._isInitialized&&await this.queue(async()=>{}),this._currentUser?._redirectEventId===e?this._currentUser:this.redirectUser?._redirectEventId===e?this.redirectUser:null}async _persistUserIfCurrent(e){if(e===this.currentUser)return this.queue(async()=>this.directlySetCurrentUser(e))}_notifyListenersIfCurrent(e){e===this.currentUser&&this.notifyAuthListeners()}_key(){return`${this.config.authDomain}:${this.config.apiKey}:${this.name}`}_startProactiveRefresh(){this.isProactiveRefreshEnabled=!0,this.currentUser&&this._currentUser._startProactiveRefresh()}_stopProactiveRefresh(){this.isProactiveRefreshEnabled=!1,this.currentUser&&this._currentUser._stopProactiveRefresh()}get _currentUser(){return this.currentUser}notifyAuthListeners(){if(!this._isInitialized)return;this.idTokenSubscription.next(this.currentUser);const e=this.currentUser?.uid??null;this.lastNotifiedUid!==e&&(this.lastNotifiedUid=e,this.authStateSubscription.next(this.currentUser))}registerStateListener(e,i,r,o){if(this._deleted)return()=>{};const c=typeof i=="function"?i:i.next.bind(i);let l=!1;const y=this._isInitialized?Promise.resolve():this._initializationPromise;if(A(y,this,"internal-error"),y.then(()=>{l||c(this.currentUser)}).catch(_=>{if(!l)if(typeof i!="function"&&i.error)i.error(_);else if(r)r(_);else throw _}),typeof i=="function"){const _=e.addObserver(i,r,o);return()=>{l=!0,_()}}else{const _=e.addObserver(i);return()=>{l=!0,_()}}}async directlySetCurrentUser(e){if(this.currentUser&&this.currentUser!==e&&this._currentUser._stopProactiveRefresh(),e&&this.isProactiveRefreshEnabled&&e._startProactiveRefresh(),this.currentUser=e,this.persistenceManager)try{e?await this.persistenceManager.setCurrentUser(e):await this.persistenceManager.removeCurrentUser()}catch(i){const r=i?.message||String(i),o=pn(this,"internal-error",`An internal AuthError has occurred: ${r}`);throw o.customData={originalError:i},o}}queue(e){return this.operations=this.operations.then(e,e),this.operations}get assertedPersistence(){return A(this.persistenceManager,this,"internal-error"),this.persistenceManager}_logFramework(e){!e||this.frameworks.includes(e)||(this.frameworks.push(e),this.frameworks.sort(),this.clientVersion=Xs(this.config.clientPlatform,this._getFrameworks()))}_getFrameworks(){return this.frameworks}async _getAdditionalHeaders(){const e={"X-Client-Version":this.clientVersion};this.app.options.appId&&(e["X-Firebase-gmpid"]=this.app.options.appId);const i=await this.heartbeatServiceProvider.getImmediate({optional:!0})?.getHeartbeatsHeader();i&&(e["X-Firebase-Client"]=i);const r=await this._getAppCheckToken();return r&&(e["X-Firebase-AppCheck"]=r),e}async _getAppCheckToken(){if(K(this.app)&&this.app.settings.appCheckToken)return this.app.settings.appCheckToken;const e=await this.appCheckServiceProvider.getImmediate({optional:!0})?.getToken();return e?.error&&Yt(`Error while retrieving App Check token: ${e.error}`),e?.token}}function ge(n){return G(n)}class Kr{constructor(e){this.auth=e,this.observer=null,this.addObserver=Na(i=>this.observer=i)}get next(){return A(this.observer,this.auth,"internal-error"),this.observer.next.bind(this.observer)}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */let gn={async loadJS(){throw new Error("Unable to load external scripts")},recaptchaV2Script:"",recaptchaEnterpriseScript:"",gapiScript:""};function bl(n){gn=n}function Qs(n){return gn.loadJS(n)}function Sl(){return gn.recaptchaEnterpriseScript}function Al(){return gn.gapiScript}function Cl(n){return`__${n}${Math.floor(Math.random()*1e6)}`}class Pl{constructor(){this.enterprise=new Rl}ready(e){e()}execute(e,i){return Promise.resolve("token")}render(e,i){return""}}class Rl{ready(e){e()}execute(e,i){return Promise.resolve("token")}render(e,i){return""}}/**
 * @license
 * Copyright 2022 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const kl="recaptcha-enterprise",Zs="NO_RECAPTCHA",Jr="onFirebaseAuthREInstanceReady";class Ae{constructor(e){this.type=kl,this.auth=ge(e)}async verify(e="verify",i=!1){async function r(c){if(!i){if(c.tenantId==null&&c._agentRecaptchaConfig!=null)return c._agentRecaptchaConfig.siteKey;if(c.tenantId!=null&&c._tenantRecaptchaConfigs[c.tenantId]!==void 0)return c._tenantRecaptchaConfigs[c.tenantId].siteKey}return new Promise(async(l,y)=>{ll(c,{clientType:"CLIENT_TYPE_WEB",version:"RECAPTCHA_ENTERPRISE"}).then(_=>{if(_.recaptchaKey===void 0)y(new Error("recaptcha Enterprise site key undefined"));else{const E=new cl(_);return c.tenantId==null?c._agentRecaptchaConfig=E:c._tenantRecaptchaConfigs[c.tenantId]=E,l(E.siteKey)}}).catch(_=>{y(_)})})}function o(c,l,y){const _=window.grecaptcha;Vr(_)?_.enterprise.ready(()=>{_.enterprise.execute(c,{action:e}).then(E=>{l(E)}).catch(()=>{l(Zs)})}):y(Error("No reCAPTCHA enterprise script loaded."))}return this.auth.settings.appVerificationDisabledForTesting?new Pl().execute("siteKey",{action:"verify"}):new Promise((c,l)=>{r(this.auth).then(async y=>{if(!i&&Vr(window.grecaptcha)&&Ae.scriptInjectionDeferred)await Ae.scriptInjectionDeferred.promise,o(y,c,l);else{if(typeof window>"u"){l(new Error("RecaptchaVerifier is only supported in browser"));return}let _=Sl();_.length!==0&&(_+=y+`&onload=${Jr}`),Ae.scriptInjectionDeferred=new bs,window[Jr]=()=>{Ae.scriptInjectionDeferred?.resolve()},Qs(_).then(()=>Ae.scriptInjectionDeferred?.promise).then(()=>{o(y,c,l)}).catch(E=>{l(E)})}}).catch(y=>{l(y)})})}}Ae.scriptInjectionDeferred=null;async function Yr(n,e,i,r=!1,o=!1){const c=new Ae(n);let l;if(o)l=Zs;else try{l=await c.verify(i)}catch{l=await c.verify(i,!0)}const y={...e};if(i==="mfaSmsEnrollment"||i==="mfaSmsSignIn"){if("phoneEnrollmentInfo"in y){const _=y.phoneEnrollmentInfo.phoneNumber,E=y.phoneEnrollmentInfo.recaptchaToken;Object.assign(y,{phoneEnrollmentInfo:{phoneNumber:_,recaptchaToken:E,captchaResponse:l,clientType:"CLIENT_TYPE_WEB",recaptchaVersion:"RECAPTCHA_ENTERPRISE"}})}else if("phoneSignInInfo"in y){const _=y.phoneSignInInfo.recaptchaToken;Object.assign(y,{phoneSignInInfo:{recaptchaToken:_,captchaResponse:l,clientType:"CLIENT_TYPE_WEB",recaptchaVersion:"RECAPTCHA_ENTERPRISE"}})}return y}return r?Object.assign(y,{captchaResp:l}):Object.assign(y,{captchaResponse:l}),Object.assign(y,{clientType:"CLIENT_TYPE_WEB"}),Object.assign(y,{recaptchaVersion:"RECAPTCHA_ENTERPRISE"}),y}async function an(n,e,i,r,o){if(n._getRecaptchaConfig()?.isProviderEnabled("EMAIL_PASSWORD_PROVIDER")){const c=await Yr(n,e,i,i==="getOobCode");return r(n,c)}else return r(n,e).catch(async c=>{if(c.code==="auth/missing-recaptcha-token"){console.log(`${i} is protected by reCAPTCHA Enterprise for this project. Automatically triggering the reCAPTCHA flow and restarting the flow.`);const l=await Yr(n,e,i,i==="getOobCode");return r(n,l)}else return Promise.reject(c)})}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Ol(n,e){const i=nt(n,"auth");if(i.isInitialized()){const o=i.getImmediate(),c=i.getOptions();if($e(c,e??{}))return o;Y(o,"already-initialized")}return i.initialize({options:e})}function Dl(n,e){const i=e?.persistence||[],r=(Array.isArray(i)?i:[i]).map(he);e?.errorMap&&n._updateErrorMap(e.errorMap),n._initializeWithPersistence(r,e?.popupRedirectResolver)}function Nl(n,e,i){const r=ge(n);A(/^https?:\/\//.test(e),r,"invalid-emulator-scheme");const o=!1,c=eo(e),{host:l,port:y}=Ll(e),_=y===null?"":`:${y}`,E={url:`${c}//${l}${_}/`},S=Object.freeze({host:l,port:y,protocol:c.replace(":",""),options:Object.freeze({disableWarnings:o})});if(!r._canInitEmulator){A(r.config.emulator&&r.emulatorConfig,r,"emulator-config-failed"),A($e(E,r.config.emulator)&&$e(S,r.emulatorConfig),r,"emulator-config-failed");return}r.config.emulator=E,r.emulatorConfig=S,r.settings.appVerificationDisabledForTesting=!0,di(l)?Ba(`${c}//${l}${_}`):Ml()}function eo(n){const e=n.indexOf(":");return e<0?"":n.substr(0,e+1)}function Ll(n){const e=eo(n),i=/(\/\/)?([^?#/]+)/.exec(n.substr(e.length));if(!i)return{host:"",port:null};const r=i[2].split("@").pop()||"",o=/^(\[[^\]]+\])(:|$)/.exec(r);if(o){const c=o[1];return{host:c,port:Xr(r.substr(c.length+1))}}else{const[c,l]=r.split(":");return{host:c,port:Xr(l)}}}function Xr(n){if(!n)return null;const e=Number(n);return isNaN(e)?null:e}function Ml(){function n(){const e=document.createElement("p"),i=e.style;e.innerText="Running in emulator mode. Do not use with production credentials.",i.position="fixed",i.width="100%",i.backgroundColor="#ffffff",i.border=".1em solid #000000",i.color="#b50000",i.bottom="0px",i.left="0px",i.margin="0px",i.zIndex="10000",i.textAlign="center",e.classList.add("firebase-emulator-warning"),document.body.appendChild(e)}typeof console<"u"&&typeof console.info=="function"&&console.info("WARNING: You are using the Auth Emulator, which is intended for local testing only.  Do not use with production credentials."),typeof window<"u"&&typeof document<"u"&&(document.readyState==="loading"?window.addEventListener("DOMContentLoaded",n):n())}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class _i{constructor(e,i){this.providerId=e,this.signInMethod=i}toJSON(){return le("not implemented")}_getIdTokenResponse(e){return le("not implemented")}_linkToIdToken(e,i){return le("not implemented")}_getReauthenticationResolver(e){return le("not implemented")}}async function Ul(n,e){return ae(n,"POST","/v1/accounts:signUp",e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function xl(n,e){return Rt(n,"POST","/v1/accounts:signInWithPassword",pe(n,e))}async function Fl(n,e){return ae(n,"POST","/v1/accounts:sendOobCode",pe(n,e))}async function jl(n,e){return Fl(n,e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Bl(n,e){return Rt(n,"POST","/v1/accounts:signInWithEmailLink",pe(n,e))}async function Hl(n,e){return Rt(n,"POST","/v1/accounts:signInWithEmailLink",pe(n,e))}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class St extends _i{constructor(e,i,r,o=null){super("password",r),this._email=e,this._password=i,this._tenantId=o}static _fromEmailAndPassword(e,i){return new St(e,i,"password")}static _fromEmailAndCode(e,i,r=null){return new St(e,i,"emailLink",r)}toJSON(){return{email:this._email,password:this._password,signInMethod:this.signInMethod,tenantId:this._tenantId}}static fromJSON(e){const i=typeof e=="string"?JSON.parse(e):e;if(i?.email&&i?.password){if(i.signInMethod==="password")return this._fromEmailAndPassword(i.email,i.password);if(i.signInMethod==="emailLink")return this._fromEmailAndCode(i.email,i.password,i.tenantId)}return null}async _getIdTokenResponse(e){switch(this.signInMethod){case"password":const i={returnSecureToken:!0,email:this._email,password:this._password,clientType:"CLIENT_TYPE_WEB"};return an(e,i,"signInWithPassword",xl);case"emailLink":return Bl(e,{email:this._email,oobCode:this._password});default:Y(e,"internal-error")}}async _linkToIdToken(e,i){switch(this.signInMethod){case"password":const r={idToken:i,returnSecureToken:!0,email:this._email,password:this._password,clientType:"CLIENT_TYPE_WEB"};return an(e,r,"signUpPassword",Ul);case"emailLink":return Hl(e,{idToken:i,email:this._email,oobCode:this._password});default:Y(e,"internal-error")}}_getReauthenticationResolver(e){return this._getIdTokenResponse(e)}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Ze(n,e){return Rt(n,"POST","/v1/accounts:signInWithIdp",pe(n,e))}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const $l="http://localhost";class Ve extends _i{constructor(){super(...arguments),this.pendingToken=null}static _fromParams(e){const i=new Ve(e.providerId,e.signInMethod);return e.idToken||e.accessToken?(e.idToken&&(i.idToken=e.idToken),e.accessToken&&(i.accessToken=e.accessToken),e.nonce&&!e.pendingToken&&(i.nonce=e.nonce),e.pendingToken&&(i.pendingToken=e.pendingToken)):e.oauthToken&&e.oauthTokenSecret?(i.accessToken=e.oauthToken,i.secret=e.oauthTokenSecret):Y("argument-error"),i}toJSON(){return{idToken:this.idToken,accessToken:this.accessToken,secret:this.secret,nonce:this.nonce,pendingToken:this.pendingToken,providerId:this.providerId,signInMethod:this.signInMethod}}static fromJSON(e){const i=typeof e=="string"?JSON.parse(e):e,{providerId:r,signInMethod:o,...c}=i;if(!r||!o)return null;const l=new Ve(r,o);return l.idToken=c.idToken||void 0,l.accessToken=c.accessToken||void 0,l.secret=c.secret,l.nonce=c.nonce,l.pendingToken=c.pendingToken||null,l}_getIdTokenResponse(e){const i=this.buildRequest();return Ze(e,i)}_linkToIdToken(e,i){const r=this.buildRequest();return r.idToken=i,Ze(e,r)}_getReauthenticationResolver(e){const i=this.buildRequest();return i.autoCreate=!1,Ze(e,i)}buildRequest(){const e={requestUri:$l,returnSecureToken:!0};if(this.pendingToken)e.pendingToken=this.pendingToken;else{const i={};this.idToken&&(i.id_token=this.idToken),this.accessToken&&(i.access_token=this.accessToken),this.secret&&(i.oauth_token_secret=this.secret),i.providerId=this.providerId,this.nonce&&!this.pendingToken&&(i.nonce=this.nonce),e.postBody=At(i)}return e}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Vl(n){switch(n){case"recoverEmail":return"RECOVER_EMAIL";case"resetPassword":return"PASSWORD_RESET";case"signIn":return"EMAIL_SIGNIN";case"verifyEmail":return"VERIFY_EMAIL";case"verifyAndChangeEmail":return"VERIFY_AND_CHANGE_EMAIL";case"revertSecondFactorAddition":return"REVERT_SECOND_FACTOR_ADDITION";default:return null}}function Wl(n){const e=_t(vt(n)).link,i=e?_t(vt(e)).deep_link_id:null,r=_t(vt(n)).deep_link_id;return(r?_t(vt(r)).link:null)||r||i||e||n}class vi{constructor(e){const i=_t(vt(e)),r=i.apiKey??null,o=i.oobCode??null,c=Vl(i.mode??null);A(r&&o&&c,"argument-error"),this.apiKey=r,this.operation=c,this.code=o,this.continueUrl=i.continueUrl??null,this.languageCode=i.lang??null,this.tenantId=i.tenantId??null}static parseLink(e){const i=Wl(e);try{return new vi(i)}catch{return null}}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class it{constructor(){this.providerId=it.PROVIDER_ID}static credential(e,i){return St._fromEmailAndPassword(e,i)}static credentialWithLink(e,i){const r=vi.parseLink(i);return A(r,"argument-error"),St._fromEmailAndCode(e,r.code,r.tenantId)}}it.PROVIDER_ID="password";it.EMAIL_PASSWORD_SIGN_IN_METHOD="password";it.EMAIL_LINK_SIGN_IN_METHOD="emailLink";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Ei{constructor(e){this.providerId=e,this.defaultLanguageCode=null,this.customParameters={}}setDefaultLanguage(e){this.defaultLanguageCode=e}setCustomParameters(e){return this.customParameters=e,this}getCustomParameters(){return this.customParameters}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class kt extends Ei{constructor(){super(...arguments),this.scopes=[]}addScope(e){return this.scopes.includes(e)||this.scopes.push(e),this}getScopes(){return[...this.scopes]}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Ce extends kt{constructor(){super("facebook.com")}static credential(e){return Ve._fromParams({providerId:Ce.PROVIDER_ID,signInMethod:Ce.FACEBOOK_SIGN_IN_METHOD,accessToken:e})}static credentialFromResult(e){return Ce.credentialFromTaggedObject(e)}static credentialFromError(e){return Ce.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e||!("oauthAccessToken"in e)||!e.oauthAccessToken)return null;try{return Ce.credential(e.oauthAccessToken)}catch{return null}}}Ce.FACEBOOK_SIGN_IN_METHOD="facebook.com";Ce.PROVIDER_ID="facebook.com";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Pe extends kt{constructor(){super("google.com"),this.addScope("profile")}static credential(e,i){return Ve._fromParams({providerId:Pe.PROVIDER_ID,signInMethod:Pe.GOOGLE_SIGN_IN_METHOD,idToken:e,accessToken:i})}static credentialFromResult(e){return Pe.credentialFromTaggedObject(e)}static credentialFromError(e){return Pe.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e)return null;const{oauthIdToken:i,oauthAccessToken:r}=e;if(!i&&!r)return null;try{return Pe.credential(i,r)}catch{return null}}}Pe.GOOGLE_SIGN_IN_METHOD="google.com";Pe.PROVIDER_ID="google.com";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Re extends kt{constructor(){super("github.com")}static credential(e){return Ve._fromParams({providerId:Re.PROVIDER_ID,signInMethod:Re.GITHUB_SIGN_IN_METHOD,accessToken:e})}static credentialFromResult(e){return Re.credentialFromTaggedObject(e)}static credentialFromError(e){return Re.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e||!("oauthAccessToken"in e)||!e.oauthAccessToken)return null;try{return Re.credential(e.oauthAccessToken)}catch{return null}}}Re.GITHUB_SIGN_IN_METHOD="github.com";Re.PROVIDER_ID="github.com";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class ke extends kt{constructor(){super("twitter.com")}static credential(e,i){return Ve._fromParams({providerId:ke.PROVIDER_ID,signInMethod:ke.TWITTER_SIGN_IN_METHOD,oauthToken:e,oauthTokenSecret:i})}static credentialFromResult(e){return ke.credentialFromTaggedObject(e)}static credentialFromError(e){return ke.credentialFromTaggedObject(e.customData||{})}static credentialFromTaggedObject({_tokenResponse:e}){if(!e)return null;const{oauthAccessToken:i,oauthTokenSecret:r}=e;if(!i||!r)return null;try{return ke.credential(i,r)}catch{return null}}}ke.TWITTER_SIGN_IN_METHOD="twitter.com";ke.PROVIDER_ID="twitter.com";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function zl(n,e){return Rt(n,"POST","/v1/accounts:signUp",pe(n,e))}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class We{constructor(e){this.user=e.user,this.providerId=e.providerId,this._tokenResponse=e._tokenResponse,this.operationType=e.operationType}static async _fromIdTokenResponse(e,i,r,o=!1){const c=await X._fromIdTokenResponse(e,r,o),l=Qr(r);return new We({user:c,providerId:l,_tokenResponse:r,operationType:i})}static async _forOperation(e,i,r){await e._updateTokensIfNecessary(r,!0);const o=Qr(r);return new We({user:e,providerId:o,_tokenResponse:r,operationType:i})}}function Qr(n){return n.providerId?n.providerId:"phoneNumber"in n?"phone":null}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class cn extends oe{constructor(e,i,r,o){super(i.code,i.message),this.operationType=r,this.user=o,Object.setPrototypeOf(this,cn.prototype),this.customData={appName:e.name,tenantId:e.tenantId??void 0,_serverResponse:i.customData._serverResponse,operationType:r}}static _fromErrorAndOperation(e,i,r,o){return new cn(e,i,r,o)}}function to(n,e,i,r){return(e==="reauthenticate"?i._getReauthenticationResolver(n):i._getIdTokenResponse(n)).catch(c=>{throw c.code==="auth/multi-factor-auth-required"?cn._fromErrorAndOperation(n,c,e,r):c})}async function Gl(n,e,i=!1){const r=await tt(n,e._linkToIdToken(n.auth,await n.getIdToken()),i);return We._forOperation(n,"link",r)}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function ql(n,e,i=!1){const{auth:r}=n;if(K(r.app))return Promise.reject(ue(r));const o="reauthenticate";try{const c=await tt(n,to(r,o,e,n),i);A(c.idToken,r,"internal-error");const l=wi(c.idToken);A(l,r,"internal-error");const{sub:y}=l;return A(n.uid===y,r,"user-mismatch"),We._forOperation(n,o,c)}catch(c){throw c?.code==="auth/user-not-found"&&Y(r,"user-mismatch"),c}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function no(n,e,i=!1){if(K(n.app))return Promise.reject(ue(n));const r="signIn",o=await to(n,r,e),c=await We._fromIdTokenResponse(n,r,o);return i||await n._updateCurrentUser(c.user),c}async function Kl(n,e){return no(ge(n),e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function io(n){const e=ge(n);e._getPasswordPolicyInternal()&&await e._updatePasswordPolicy()}async function Vf(n,e,i){const r=ge(n);await an(r,{requestType:"PASSWORD_RESET",email:e,clientType:"CLIENT_TYPE_WEB"},"getOobCode",jl)}async function Wf(n,e,i){if(K(n.app))return Promise.reject(ue(n));const r=ge(n),l=await an(r,{returnSecureToken:!0,email:e,password:i,clientType:"CLIENT_TYPE_WEB"},"signUpPassword",zl).catch(_=>{throw _.code==="auth/password-does-not-meet-requirements"&&io(n),_}),y=await We._fromIdTokenResponse(r,"signIn",l);return await r._updateCurrentUser(y.user),y}function zf(n,e,i){return K(n.app)?Promise.reject(ue(n)):Kl(G(n),it.credential(e,i)).catch(async r=>{throw r.code==="auth/password-does-not-meet-requirements"&&io(n),r})}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Jl(n,e){return ae(n,"POST","/v1/accounts:update",e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Gf(n,e){const{displayName:i,photoURL:r}=e;if(i===void 0&&r===void 0)return;const o=G(n),l={idToken:await o.getIdToken(),displayName:i,photoUrl:r,returnSecureToken:!0},y=await tt(o,Jl(o.auth,l));o.displayName=y.displayName||null,o.photoURL=y.photoUrl||null;const _=o.providerData.find(({providerId:E})=>E==="password");_&&(_.displayName=o.displayName,_.photoURL=o.photoURL),await o._updateTokensIfNecessary(y)}function Yl(n,e,i,r){return G(n).onIdTokenChanged(e,i,r)}function Xl(n,e,i){return G(n).beforeAuthStateChanged(e,i)}function qf(n,e,i,r){return G(n).onAuthStateChanged(e,i,r)}function Kf(n){return G(n).signOut()}const ln="__sak";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class ro{constructor(e,i){this.storageRetriever=e,this.type=i}_isAvailable(){try{return this.storage?(this.storage.setItem(ln,"1"),this.storage.removeItem(ln),Promise.resolve(!0)):Promise.resolve(!1)}catch{return Promise.resolve(!1)}}_set(e,i){return this.storage.setItem(e,JSON.stringify(i)),Promise.resolve()}_get(e){const i=this.storage.getItem(e);return Promise.resolve(i?JSON.parse(i):null)}_remove(e){return this.storage.removeItem(e),Promise.resolve()}get storage(){return this.storageRetriever()}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ql=1e3,Zl=10;class so extends ro{constructor(){super(()=>window.localStorage,"LOCAL"),this.boundEventHandler=(e,i)=>this.onStorageEvent(e,i),this.listeners={},this.localCache={},this.pollTimer=null,this.fallbackToPolling=Ys(),this._shouldAllowMigration=!0}forAllChangedKeys(e){for(const i of Object.keys(this.listeners)){const r=this.storage.getItem(i),o=this.localCache[i];r!==o&&e(i,o,r)}}onStorageEvent(e,i=!1){if(!e.key){this.forAllChangedKeys((l,y,_)=>{this.notifyListeners(l,_)});return}const r=e.key;i?this.detachListener():this.stopPolling();const o=()=>{const l=this.storage.getItem(r);!i&&this.localCache[r]===l||this.notifyListeners(r,l)},c=this.storage.getItem(r);wl()&&c!==e.newValue&&e.newValue!==e.oldValue?setTimeout(o,Zl):o()}notifyListeners(e,i){this.localCache[e]=i;const r=this.listeners[e];if(r)for(const o of Array.from(r))o(i&&JSON.parse(i))}startPolling(){this.stopPolling(),this.pollTimer=setInterval(()=>{this.forAllChangedKeys((e,i,r)=>{this.onStorageEvent(new StorageEvent("storage",{key:e,oldValue:i,newValue:r}),!0)})},Ql)}stopPolling(){this.pollTimer&&(clearInterval(this.pollTimer),this.pollTimer=null)}attachListener(){window.addEventListener("storage",this.boundEventHandler)}detachListener(){window.removeEventListener("storage",this.boundEventHandler)}_addListener(e,i){Object.keys(this.listeners).length===0&&(this.fallbackToPolling?this.startPolling():this.attachListener()),this.listeners[e]||(this.listeners[e]=new Set,this.localCache[e]=this.storage.getItem(e)),this.listeners[e].add(i)}_removeListener(e,i){this.listeners[e]&&(this.listeners[e].delete(i),this.listeners[e].size===0&&delete this.listeners[e]),Object.keys(this.listeners).length===0&&(this.detachListener(),this.stopPolling())}async _set(e,i){await super._set(e,i),this.localCache[e]=JSON.stringify(i)}async _get(e){const i=await super._get(e);return this.localCache[e]=JSON.stringify(i),i}async _remove(e){await super._remove(e),delete this.localCache[e]}}so.type="LOCAL";const eh=so;/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class oo extends ro{constructor(){super(()=>window.sessionStorage,"SESSION")}_addListener(e,i){}_removeListener(e,i){}}oo.type="SESSION";const ao=oo;/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function th(n){return Promise.all(n.map(async e=>{try{return{fulfilled:!0,value:await e}}catch(i){return{fulfilled:!1,reason:i}}}))}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class mn{constructor(e){this.eventTarget=e,this.handlersMap={},this.boundEventHandler=this.handleEvent.bind(this)}static _getInstance(e){const i=this.receivers.find(o=>o.isListeningto(e));if(i)return i;const r=new mn(e);return this.receivers.push(r),r}isListeningto(e){return this.eventTarget===e}async handleEvent(e){const i=e,{eventId:r,eventType:o,data:c}=i.data,l=this.handlersMap[o];if(!l?.size)return;i.ports[0].postMessage({status:"ack",eventId:r,eventType:o});const y=Array.from(l).map(async E=>E(i.origin,c)),_=await th(y);i.ports[0].postMessage({status:"done",eventId:r,eventType:o,response:_})}_subscribe(e,i){Object.keys(this.handlersMap).length===0&&this.eventTarget.addEventListener("message",this.boundEventHandler),this.handlersMap[e]||(this.handlersMap[e]=new Set),this.handlersMap[e].add(i)}_unsubscribe(e,i){this.handlersMap[e]&&i&&this.handlersMap[e].delete(i),(!i||this.handlersMap[e].size===0)&&delete this.handlersMap[e],Object.keys(this.handlersMap).length===0&&this.eventTarget.removeEventListener("message",this.boundEventHandler)}}mn.receivers=[];/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Ti(n="",e=10){let i="";for(let r=0;r<e;r++)i+=Math.floor(Math.random()*10);return n+i}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class nh{constructor(e){this.target=e,this.handlers=new Set}removeMessageHandler(e){e.messageChannel&&(e.messageChannel.port1.removeEventListener("message",e.onMessage),e.messageChannel.port1.close()),this.handlers.delete(e)}async _send(e,i,r=50){const o=typeof MessageChannel<"u"?new MessageChannel:null;if(!o)throw new Error("connection_unavailable");let c,l;return new Promise((y,_)=>{const E=Ti("",20);o.port1.start();const S=setTimeout(()=>{_(new Error("unsupported_event"))},r);l={messageChannel:o,onMessage(b){const C=b;if(C.data.eventId===E)switch(C.data.status){case"ack":clearTimeout(S),c=setTimeout(()=>{_(new Error("timeout"))},3e3);break;case"done":clearTimeout(c),y(C.data.response);break;default:clearTimeout(S),clearTimeout(c),_(new Error("invalid_response"));break}}},this.handlers.add(l),o.port1.addEventListener("message",l.onMessage),this.target.postMessage({eventType:e,eventId:E,data:i},[o.port2])}).finally(()=>{l&&this.removeMessageHandler(l)})}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ie(){return window}function ih(n){ie().location.href=n}/**
 * @license
 * Copyright 2020 Google LLC.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function co(){return typeof ie().WorkerGlobalScope<"u"&&typeof ie().importScripts=="function"}async function rh(){if(!navigator?.serviceWorker)return null;try{return(await navigator.serviceWorker.ready).active}catch{return null}}function sh(){return navigator?.serviceWorker?.controller||null}function oh(){return co()?self:null}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const lo="firebaseLocalStorageDb",ah=1,hn="firebaseLocalStorage",ho="fbase_key",ch=800,lh=3,Zr=800,yn=2500,Tt="DB_TIMEOUT";class Ot{constructor(e){this.request=e}toPromise(e=yn){return new Promise((i,r)=>{let o=!1;const c=setTimeout(()=>{if(!o){o=!0;try{this.request.transaction?.abort()}catch{}r(new Error(Tt))}},e);this.request.addEventListener("success",()=>{o||(o=!0,clearTimeout(c),i(this.request.result))}),this.request.addEventListener("error",()=>{o||(o=!0,clearTimeout(c),r(this.request.error))})})}}function wn(n,e){return n.transaction([hn],e?"readwrite":"readonly").objectStore(hn)}function hh(){const n=indexedDB.deleteDatabase(lo);return new Ot(n).toPromise()}function uo(){const n=indexedDB.open(lo,ah);return new Promise((e,i)=>{let r=!1;const o=setTimeout(()=>{r||(r=!0,i(new Error(Tt)))},yn);n.addEventListener("error",()=>{r||(r=!0,clearTimeout(o),i(n.error))}),n.addEventListener("upgradeneeded",()=>{const c=n.result;try{c.createObjectStore(hn,{keyPath:ho})}catch(l){r||(r=!0,clearTimeout(o),i(l))}}),n.addEventListener("success",async()=>{const c=n.result;if(r){c.close();return}if(clearTimeout(o),c.objectStoreNames.contains(hn))r=!0,e(c);else{c.close();try{await hh();const l=await uo();r=!0,e(l)}catch(l){r||(r=!0,i(l))}}})})}async function es(n,e,i,r=yn){const o=wn(n,!0).put({[ho]:e,value:i});return new Ot(o).toPromise(r)}async function uh(n,e){const i=wn(n,!1).get(e),r=await new Ot(i).toPromise();return r===void 0?null:r.value}function ts(n,e,i=yn){const r=wn(n,!0).delete(e);return new Ot(r).toPromise(i)}class fo{registerLifecycleListeners(){typeof window<"u"&&typeof window.addEventListener=="function"&&(window.addEventListener("pagehide",this.onPageHide),window.addEventListener("pageshow",this.onPageShow))}unregisterLifecycleListeners(){typeof window<"u"&&typeof window.removeEventListener=="function"&&(window.removeEventListener("pagehide",this.onPageHide),window.removeEventListener("pageshow",this.onPageShow))}constructor(){this.type="LOCAL",this.dbPromise=null,this._shouldAllowMigration=!0,this.listeners={},this.localCache={},this.pollTimer=null,this.isClosing=!1,this.pendingWrites=0,this._lastProbeTimedOut=!1,this.receiver=null,this.sender=null,this.serviceWorkerReceiverAvailable=!1,this.activeServiceWorker=null,this.onPageHide=()=>{this.isClosing=!0,this.stopPolling(),this.dbPromise&&(this.dbPromise.then(e=>e.close()).catch(()=>{}),this.dbPromise=null)},this.onPageShow=()=>{this.isClosing&&(this.isClosing=!1,Object.keys(this.listeners).length>0&&this.startPolling())},this._workerInitializationPromise=this.initializeServiceWorkerMessaging().then(()=>{},()=>{})}async _openDb(){if(this.dbPromise)return this.dbPromise;const e=uo();return this.dbPromise=e,e.catch(()=>{this.dbPromise===e&&(this.dbPromise=null)}),e}async _withRetries(e){let i=0;for(;;){let r,o=null;try{const c=this._openDb();return o=this.dbPromise,r=await c,await e(r)}catch(c){if(r)r.close(),o&&this.dbPromise===o&&(this.dbPromise=null);else if(this.dbPromise&&this.dbPromise===o){const y=this.dbPromise;this.dbPromise=null;try{(await y).close()}catch{}}if(c instanceof Error&&c.message===Tt||i++>lh)throw c}}}async initializeServiceWorkerMessaging(){return co()?this.initializeReceiver():this.initializeSender()}async initializeReceiver(){this.receiver=mn._getInstance(oh()),this.receiver._subscribe("keyChanged",async(e,i)=>({keyProcessed:(await this._poll()).includes(i.key)})),this.receiver._subscribe("ping",async(e,i)=>["keyChanged"])}async initializeSender(){if(this.activeServiceWorker=await rh(),!this.activeServiceWorker)return;this.sender=new nh(this.activeServiceWorker);const e=await this.sender._send("ping",{},800);e&&e[0]?.fulfilled&&e[0]?.value.includes("keyChanged")&&(this.serviceWorkerReceiverAvailable=!0)}async notifyServiceWorker(e){if(!(!this.sender||!this.activeServiceWorker||sh()!==this.activeServiceWorker))try{await this.sender._send("keyChanged",{key:e},this.serviceWorkerReceiverAvailable?800:50)}catch{}}async _isAvailable(){this._lastProbeTimedOut=!1;try{return indexedDB?(await this._withRetries(async e=>{await es(e,ln,"1",Zr),await ts(e,ln,Zr)}),!0):!1}catch(e){this._lastProbeTimedOut=e instanceof Error&&e.message===Tt}return!1}async _withPendingWrite(e){this.pendingWrites++;try{await e()}finally{this.pendingWrites--}}async _set(e,i){return this._withPendingWrite(async()=>(await this._withRetries(r=>es(r,e,i)),this.localCache[e]=i,this.notifyServiceWorker(e)))}async _get(e){try{const i=await this._withRetries(r=>uh(r,e));return this.localCache[e]=i,i}catch(i){if(i instanceof Error&&i.message===Tt&&this.localCache[e]!=null)return this.localCache[e];throw i}}async _remove(e){return this._withPendingWrite(async()=>(await this._withRetries(i=>ts(i,e)),delete this.localCache[e],this.notifyServiceWorker(e)))}async _poll(){if(this.isClosing)return[];try{const e=await this._withRetries(o=>{const c=wn(o,!1).getAll();return new Ot(c).toPromise()});if(this.isClosing)return[];if(!e)return[];if(this.pendingWrites!==0)return[];const i=[],r=new Set;if(e.length!==0)for(const{fbase_key:o,value:c}of e)r.add(o),JSON.stringify(this.localCache[o])!==JSON.stringify(c)&&(this.notifyListeners(o,c),i.push(o));for(const o of Object.keys(this.localCache))this.localCache[o]&&!r.has(o)&&(this.notifyListeners(o,null),i.push(o));return i}catch(e){return this.isClosing||Yt(`Firebase Auth cross-tab polling failed with error: ${e}`),[]}}notifyListeners(e,i){this.localCache[e]=i;const r=this.listeners[e];if(r)for(const o of Array.from(r))o(i)}startPolling(){this.stopPolling(),this.pollTimer=setInterval(async()=>this._poll(),ch)}stopPolling(){this.pollTimer&&(clearInterval(this.pollTimer),this.pollTimer=null)}_addListener(e,i){Object.keys(this.listeners).length===0&&(this.startPolling(),this.registerLifecycleListeners()),this.listeners[e]||(this.listeners[e]=new Set,e in this.localCache||this._get(e).catch(()=>{})),this.listeners[e].add(i)}_removeListener(e,i){this.listeners[e]&&(this.listeners[e].delete(i),this.listeners[e].size===0&&delete this.listeners[e]),Object.keys(this.listeners).length===0&&(this.stopPolling(),this.unregisterLifecycleListeners())}}fo.type="LOCAL";const fh=fo;new Pt(3e4,6e4);/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function po(n,e){return e?he(e):(A(n._popupRedirectResolver,n,"argument-error"),n._popupRedirectResolver)}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class bi extends _i{constructor(e){super("custom","custom"),this.params=e}_getIdTokenResponse(e){return Ze(e,this._buildIdpRequest())}_linkToIdToken(e,i){return Ze(e,this._buildIdpRequest(i))}_getReauthenticationResolver(e){return Ze(e,this._buildIdpRequest())}_buildIdpRequest(e){const i={requestUri:this.params.requestUri,sessionId:this.params.sessionId,postBody:this.params.postBody,tenantId:this.params.tenantId,pendingToken:this.params.pendingToken,returnSecureToken:!0,returnIdpCredential:!0};return e&&(i.idToken=e),i}}function dh(n){return no(n.auth,new bi(n),n.bypassAuthState)}function ph(n){const{auth:e,user:i}=n;return A(i,e,"internal-error"),ql(i,new bi(n),n.bypassAuthState)}async function gh(n){const{auth:e,user:i}=n;return A(i,e,"internal-error"),Gl(i,new bi(n),n.bypassAuthState)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class go{constructor(e,i,r,o,c=!1){this.auth=e,this.resolver=r,this.user=o,this.bypassAuthState=c,this.pendingPromise=null,this.eventManager=null,this.filter=Array.isArray(i)?i:[i]}execute(){return new Promise(async(e,i)=>{this.pendingPromise={resolve:e,reject:i};try{if(this.eventManager=await this.resolver._initialize(this.auth),!this.pendingPromise||(await this.onExecution(),!this.pendingPromise))return;this.eventManager.registerConsumer(this)}catch(r){this.pendingPromise&&this.reject(r)}})}async onAuthEvent(e){if(!this.pendingPromise)return;const{urlResponse:i,sessionId:r,postBody:o,tenantId:c,error:l,type:y}=e;if(l){this.reject(l);return}const _={auth:this.auth,requestUri:i,sessionId:r,tenantId:c||void 0,postBody:o||void 0,user:this.user,bypassAuthState:this.bypassAuthState};try{this.resolve(await this.getIdpTask(y)(_))}catch(E){this.reject(E)}}onError(e){this.reject(e)}getIdpTask(e){switch(e){case"signInViaPopup":case"signInViaRedirect":return dh;case"linkViaPopup":case"linkViaRedirect":return gh;case"reauthViaPopup":case"reauthViaRedirect":return ph;default:Y(this.auth,"internal-error")}}resolve(e){de(this.pendingPromise,"Pending promise was never set"),this.pendingPromise.resolve(e),this.unregisterAndCleanUp()}reject(e){de(this.pendingPromise,"Pending promise was never set"),this.pendingPromise.reject(e),this.unregisterAndCleanUp()}unregisterAndCleanUp(){this.eventManager&&this.eventManager.unregisterConsumer(this),this.pendingPromise=null,this.cleanUp()}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const mh=new Pt(2e3,1e4);async function Jf(n,e,i){if(K(n.app))return Promise.reject(Q(n,"operation-not-supported-in-this-environment"));const r=ge(n);Zc(n,e,Ei);const o=po(r,i);return new je(r,"signInViaPopup",e,o).executeNotNull()}class je extends go{constructor(e,i,r,o,c){super(e,i,o,c),this.provider=r,this.authWindow=null,this.pollId=null,je.currentPopupAction&&je.currentPopupAction.cancel(),je.currentPopupAction=this}async executeNotNull(){const e=await this.execute();return A(e,this.auth,"internal-error"),e}async onExecution(){de(this.filter.length===1,"Popup operations only handle one event");const e=Ti();this.authWindow=await this.resolver._openPopup(this.auth,this.provider,this.filter[0],e),this.authWindow.associatedEvent=e,this.resolver._originValidation(this.auth).catch(i=>{this.reject(i)}),this.resolver._isIframeWebStorageSupported(this.auth,i=>{i||this.reject(Q(this.auth,"web-storage-unsupported"))}),this.pollUserCancellation()}get eventId(){return this.authWindow?.associatedEvent||null}cancel(){this.reject(Q(this.auth,"cancelled-popup-request"))}cleanUp(){this.authWindow&&this.authWindow.close(),this.pollId&&window.clearTimeout(this.pollId),this.authWindow=null,this.pollId=null,je.currentPopupAction=null}pollUserCancellation(){const e=()=>{if(this.authWindow?.window?.closed){this.pollId=window.setTimeout(()=>{this.pollId=null,this.reject(Q(this.auth,"popup-closed-by-user"))},8e3);return}this.pollId=window.setTimeout(e,mh.get())};e()}}je.currentPopupAction=null;/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const yh="pendingRedirect",Zt=new Map;class wh extends go{constructor(e,i,r=!1){super(e,["signInViaRedirect","linkViaRedirect","reauthViaRedirect","unknown"],i,void 0,r),this.eventId=null}async execute(){let e=Zt.get(this.auth._key());if(!e){try{const r=await Ih(this.resolver,this.auth)?await super.execute():null;e=()=>Promise.resolve(r)}catch(i){e=()=>Promise.reject(i)}Zt.set(this.auth._key(),e)}return this.bypassAuthState||Zt.set(this.auth._key(),()=>Promise.resolve(null)),e()}async onAuthEvent(e){if(e.type==="signInViaRedirect")return super.onAuthEvent(e);if(e.type==="unknown"){this.resolve(null);return}if(e.eventId){const i=await this.auth._redirectUserForId(e.eventId);if(i)return this.user=i,super.onAuthEvent(e);this.resolve(null)}}async onExecution(){}cleanUp(){}}async function Ih(n,e){const i=Eh(e),r=vh(n);if(!await r._isAvailable())return!1;const o=await r._get(i)==="true";return await r._remove(i),o}function _h(n,e){Zt.set(n._key(),e)}function vh(n){return he(n._redirectPersistence)}function Eh(n){return Qt(yh,n.config.apiKey,n.name)}async function Th(n,e,i=!1){if(K(n.app))return Promise.reject(ue(n));const r=ge(n),o=po(r,e),l=await new wh(r,o,i).execute();return l&&!i&&(delete l.user._redirectEventId,await r._persistUserIfCurrent(l.user),await r._setRedirectUser(null,e)),l}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const bh=10*60*1e3;class Sh{constructor(e){this.auth=e,this.cachedEventUids=new Set,this.consumers=new Set,this.queuedRedirectEvent=null,this.hasHandledPotentialRedirect=!1,this.lastProcessedEventTime=Date.now()}registerConsumer(e){this.consumers.add(e),this.queuedRedirectEvent&&this.isEventForConsumer(this.queuedRedirectEvent,e)&&(this.sendToConsumer(this.queuedRedirectEvent,e),this.saveEventToCache(this.queuedRedirectEvent),this.queuedRedirectEvent=null)}unregisterConsumer(e){this.consumers.delete(e)}onEvent(e){if(this.hasEventBeenHandled(e))return!1;let i=!1;return this.consumers.forEach(r=>{this.isEventForConsumer(e,r)&&(i=!0,this.sendToConsumer(e,r),this.saveEventToCache(e))}),this.hasHandledPotentialRedirect||!Ah(e)||(this.hasHandledPotentialRedirect=!0,i||(this.queuedRedirectEvent=e,i=!0)),i}sendToConsumer(e,i){if(e.error&&!mo(e)){const r=e.error.code?.split("auth/")[1]||"internal-error";i.onError(Q(this.auth,r))}else i.onAuthEvent(e)}isEventForConsumer(e,i){const r=i.eventId===null||!!e.eventId&&e.eventId===i.eventId;return i.filter.includes(e.type)&&r}hasEventBeenHandled(e){return Date.now()-this.lastProcessedEventTime>=bh&&this.cachedEventUids.clear(),this.cachedEventUids.has(ns(e))}saveEventToCache(e){this.cachedEventUids.add(ns(e)),this.lastProcessedEventTime=Date.now()}}function ns(n){return[n.type,n.eventId,n.sessionId,n.tenantId].filter(e=>e).join("-")}function mo({type:n,error:e}){return n==="unknown"&&e?.code==="auth/no-auth-event"}function Ah(n){switch(n.type){case"signInViaRedirect":case"linkViaRedirect":case"reauthViaRedirect":return!0;case"unknown":return mo(n);default:return!1}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Ch(n,e={}){return ae(n,"GET","/v1/projects",e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ph=/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,Rh=/^https?/;async function kh(n){if(n.config.emulator)return;const{authorizedDomains:e}=await Ch(n);for(const i of e)try{if(Oh(i))return}catch{}Y(n,"unauthorized-domain")}function Oh(n){const e=ai(),{protocol:i,hostname:r}=new URL(e);if(n.startsWith("chrome-extension://")){const l=new URL(n);return l.hostname===""&&r===""?i==="chrome-extension:"&&n.replace("chrome-extension://","")===e.replace("chrome-extension://",""):i==="chrome-extension:"&&l.hostname===r}if(!Rh.test(i))return!1;if(Ph.test(n))return r===n;const o=n.replace(/\./g,"\\.");return new RegExp("^(.+\\."+o+"|"+o+")$","i").test(r)}/**
 * @license
 * Copyright 2020 Google LLC.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Dh=new Pt(3e4,6e4);function is(){const n=ie().___jsl;if(n?.H){for(const e of Object.keys(n.H))if(n.H[e].r=n.H[e].r||[],n.H[e].L=n.H[e].L||[],n.H[e].r=[...n.H[e].L],n.CP)for(let i=0;i<n.CP.length;i++)n.CP[i]=null}}function Nh(n){return new Promise((e,i)=>{function r(){is(),gapi.load("gapi.iframes",{callback:()=>{e(gapi.iframes.getContext())},ontimeout:()=>{is(),i(Q(n,"network-request-failed"))},timeout:Dh.get()})}if(ie().gapi?.iframes?.Iframe)e(gapi.iframes.getContext());else if(ie().gapi?.load)r();else{const o=Cl("iframefcb");return ie()[o]=()=>{gapi.load?r():i(Q(n,"network-request-failed"))},Qs(`${Al()}?onload=${o}`).catch(c=>i(c))}}).catch(e=>{throw en=null,e})}let en=null;function Lh(n){return en=en||Nh(n),en}/**
 * @license
 * Copyright 2020 Google LLC.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Mh=new Pt(5e3,15e3),Uh="__/auth/iframe",xh="emulator/auth/iframe",Fh={style:{position:"absolute",top:"-100px",width:"1px",height:"1px"},"aria-hidden":"true",tabindex:"-1"},jh=new Map([["identitytoolkit.googleapis.com","p"],["staging-identitytoolkit.sandbox.googleapis.com","s"],["test-identitytoolkit.sandbox.googleapis.com","t"]]);function Bh(n){const e=n.config;A(e.authDomain,n,"auth-domain-config-required");const i=e.emulator?yi(e,xh):`https://${n.config.authDomain}/${Uh}`,r={apiKey:e.apiKey,appName:n.name,v:Ct},o=jh.get(n.config.apiHost);o&&(r.eid=o);const c=n._getFrameworks();return c.length&&(r.fw=c.join(",")),`${i}?${At(r).slice(1)}`}async function Hh(n){const e=await Lh(n),i=ie().gapi;return A(i,n,"internal-error"),e.open({where:document.body,url:Bh(n),messageHandlersFilter:i.iframes.CROSS_ORIGIN_IFRAMES_FILTER,attributes:Fh,dontclear:!0},r=>new Promise(async(o,c)=>{await r.restyle({setHideOnLeave:!1});const l=Q(n,"network-request-failed"),y=ie().setTimeout(()=>{c(l)},Mh.get());function _(){ie().clearTimeout(y),o(r)}r.ping(_).then(_,()=>{c(l)})}))}/**
 * @license
 * Copyright 2020 Google LLC.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const $h={location:"yes",resizable:"yes",statusbar:"yes",toolbar:"no"},Vh=500,Wh=600,zh="_blank",Gh="http://localhost";class rs{constructor(e){this.window=e,this.associatedEvent=null}close(){if(this.window)try{this.window.close()}catch{}}}function qh(n,e,i,r=Vh,o=Wh){const c=Math.max((window.screen.availHeight-o)/2,0).toString(),l=Math.max((window.screen.availWidth-r)/2,0).toString();let y="";const _={...$h,width:r.toString(),height:o.toString(),top:c,left:l},E=$().toLowerCase();i&&(y=zs(E)?zh:i),Vs(E)&&(e=e||Gh,_.scrollbars="yes");const S=Object.entries(_).reduce((C,[N,D])=>`${C}${N}=${D},`,"");if(yl(E)&&y!=="_self")return Kh(e||"",y),new rs(null);const b=window.open(e||"",y,S);A(b,n,"popup-blocked");try{b.focus()}catch{}return new rs(b)}function Kh(n,e){const i=document.createElement("a");i.href=n,i.target=e;const r=document.createEvent("MouseEvent");r.initMouseEvent("click",!0,!0,window,1,0,0,0,0,!1,!1,!1,!1,1,null),i.dispatchEvent(r)}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Jh="__/auth/handler",Yh="emulator/auth/handler",Xh=encodeURIComponent("fac");async function ss(n,e,i,r,o,c){A(n.config.authDomain,n,"auth-domain-config-required"),A(n.config.apiKey,n,"invalid-api-key");const l={apiKey:n.config.apiKey,appName:n.name,authType:i,redirectUrl:r,v:Ct,eventId:o};if(e instanceof Ei){e.setDefaultLanguage(n.languageCode),l.providerId=e.providerId||"",Da(e.getCustomParameters())||(l.customParameters=JSON.stringify(e.getCustomParameters()));for(const[S,b]of Object.entries({}))l[S]=b}if(e instanceof kt){const S=e.getScopes().filter(b=>b!=="");S.length>0&&(l.scopes=S.join(","))}n.tenantId&&(l.tid=n.tenantId);const y=l;for(const S of Object.keys(y))y[S]===void 0&&delete y[S];const _=await n._getAppCheckToken(),E=_?`#${Xh}=${encodeURIComponent(_)}`:"";return`${Qh(n)}?${At(y).slice(1)}${E}`}function Qh({config:n}){return n.emulator?yi(n,Yh):`https://${n.authDomain}/${Jh}`}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Xn="webStorageSupport";class Zh{constructor(){this.eventManagers={},this.iframes={},this.originValidationPromises={},this._redirectPersistence=ao,this._completeRedirectFn=Th,this._overrideRedirectResult=_h}async _openPopup(e,i,r,o){de(this.eventManagers[e._key()]?.manager,"_initialize() not called before _openPopup()");const c=await ss(e,i,r,ai(),o);return qh(e,c,Ti())}async _openRedirect(e,i,r,o){await this._originValidation(e);const c=await ss(e,i,r,ai(),o);return ih(c),new Promise(()=>{})}_initialize(e){const i=e._key();if(this.eventManagers[i]){const{manager:o,promise:c}=this.eventManagers[i];return o?Promise.resolve(o):(de(c,"If manager is not set, promise should be"),c)}const r=this.initAndGetManager(e);return this.eventManagers[i]={promise:r},r.catch(()=>{delete this.eventManagers[i]}),r}async initAndGetManager(e){const i=await Hh(e),r=new Sh(e);return i.register("authEvent",o=>(A(o?.authEvent,e,"invalid-auth-event"),{status:r.onEvent(o.authEvent)?"ACK":"ERROR"}),gapi.iframes.CROSS_ORIGIN_IFRAMES_FILTER),this.eventManagers[e._key()]={manager:r},this.iframes[e._key()]=i,r}_isIframeWebStorageSupported(e,i){this.iframes[e._key()].send(Xn,{type:Xn},o=>{const c=o?.[0]?.[Xn];c!==void 0&&i(!!c),Y(e,"internal-error")},gapi.iframes.CROSS_ORIGIN_IFRAMES_FILTER)}_originValidation(e){const i=e._key();return this.originValidationPromises[i]||(this.originValidationPromises[i]=kh(e)),this.originValidationPromises[i]}get _shouldInitProactively(){return Ys()||Ws()||Ii()}}const eu=Zh;var os="@firebase/auth",as="1.13.11";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class tu{constructor(e){this.auth=e,this.internalListeners=new Map}getUid(){return this.assertAuthConfigured(),this.auth.currentUser?.uid||null}async getToken(e){return this.assertAuthConfigured(),await this.auth._initializationPromise,this.auth.currentUser?{accessToken:await this.auth.currentUser.getIdToken(e)}:null}addAuthTokenListener(e){if(this.assertAuthConfigured(),this.internalListeners.has(e))return;const i=this.auth.onIdTokenChanged(r=>{e(r?.stsTokenManager.accessToken||null)});this.internalListeners.set(e,i),this.updateProactiveRefresh()}removeAuthTokenListener(e){this.assertAuthConfigured();const i=this.internalListeners.get(e);i&&(this.internalListeners.delete(e),i(),this.updateProactiveRefresh())}assertAuthConfigured(){A(this.auth._initializationPromise,"dependent-sdk-initialized-before-auth")}updateProactiveRefresh(){this.internalListeners.size>0?this.auth._startProactiveRefresh():this.auth._stopProactiveRefresh()}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function nu(n){switch(n){case"Node":return"node";case"ReactNative":return"rn";case"Worker":return"webworker";case"Cordova":return"cordova";case"WebExtension":return"web-extension";default:return}}function iu(n){fe(new re("auth",(e,{options:i})=>{const r=e.getProvider("app").getImmediate(),o=e.getProvider("heartbeat"),c=e.getProvider("app-check-internal"),{apiKey:l,authDomain:y}=r.options;A(l&&!l.includes(":"),"invalid-api-key",{appName:r.name});const _={apiKey:l,authDomain:y,clientPlatform:n,apiHost:"identitytoolkit.googleapis.com",tokenApiHost:"securetoken.googleapis.com",apiScheme:"https",sdkClientVersion:Xs(n)},E=new Tl(r,o,c,_);return Dl(E,i),E},"PUBLIC").setInstantiationMode("EXPLICIT").setInstanceCreatedCallback((e,i,r)=>{e.getProvider("auth-internal").initialize()})),fe(new re("auth-internal",e=>{const i=ge(e.getProvider("auth").getImmediate());return(r=>new tu(r))(i)},"PRIVATE").setInstantiationMode("EXPLICIT")),ne(os,as,nu(n)),ne(os,as,"esm2020")}/**
 * @license
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ru(){return document.getElementsByTagName("head")?.[0]??document}function su(n){return new Promise((e,i)=>{const r=document.createElement("script");try{Ls(r,n)}catch(o){i(o);return}r.onload=e,r.onerror=o=>{const c=Q("internal-error");c.customData=o,i(c)},r.type="text/javascript",r.charset="UTF-8",ru().appendChild(r)})}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const ou=5*60,au=Ts("authIdTokenMaxAge")||ou;let cs=null;const cu=n=>async e=>{const i=e&&await e.getIdTokenResult(),r=i&&(new Date().getTime()-Date.parse(i.issuedAtTime))/1e3;if(r&&r>au)return;const o=i?.token;cs!==o&&(cs=o,await fetch(n,{method:o?"POST":"DELETE",headers:o?{Authorization:`Bearer ${o}`}:{}}))};function Yf(n=Rs()){const e=nt(n,"auth");if(e.isInitialized())return e.getImmediate();const i=Ol(n,{popupRedirectResolver:eu,persistence:[fh,eh,ao]}),r=Ts("authTokenSyncURL");if(r&&typeof isSecureContext=="boolean"&&isSecureContext){const c=new URL(r,location.origin);if(location.origin===c.origin){const l=cu(c.toString());Xl(i,l,()=>l(i.currentUser)),Yl(i,y=>l(y))}}const o=vs("auth");return o&&Nl(i,`http://${o}`),i}bl({loadJS:su,gapiScript:"https://apis.google.com/js/api.js",recaptchaV2Script:"https://www.google.com/recaptcha/api.js",recaptchaEnterpriseScript:"https://www.google.com/recaptcha/enterprise.js?render="});iu("Browser");var ls=typeof globalThis<"u"?globalThis:typeof window<"u"?window:typeof global<"u"?global:typeof self<"u"?self:{};/** @license
Copyright The Closure Library Authors.
SPDX-License-Identifier: Apache-2.0
*/var lu,hu;(function(){var n;/** @license

 Copyright The Closure Library Authors.
 SPDX-License-Identifier: Apache-2.0
*/function e(g,u){function d(){}d.prototype=u.prototype,g.F=u.prototype,g.prototype=new d,g.prototype.constructor=g,g.D=function(m,p,I){for(var f=Array(arguments.length-2),V=2;V<arguments.length;V++)f[V-2]=arguments[V];return u.prototype[p].apply(m,f)}}function i(){this.blockSize=-1}function r(){this.blockSize=-1,this.blockSize=64,this.g=Array(4),this.C=Array(this.blockSize),this.o=this.h=0,this.u()}e(r,i),r.prototype.u=function(){this.g[0]=1732584193,this.g[1]=4023233417,this.g[2]=2562383102,this.g[3]=271733878,this.o=this.h=0};function o(g,u,d){d||(d=0);const m=Array(16);if(typeof u=="string")for(var p=0;p<16;++p)m[p]=u.charCodeAt(d++)|u.charCodeAt(d++)<<8|u.charCodeAt(d++)<<16|u.charCodeAt(d++)<<24;else for(p=0;p<16;++p)m[p]=u[d++]|u[d++]<<8|u[d++]<<16|u[d++]<<24;u=g.g[0],d=g.g[1],p=g.g[2];let I=g.g[3],f;f=u+(I^d&(p^I))+m[0]+3614090360&4294967295,u=d+(f<<7&4294967295|f>>>25),f=I+(p^u&(d^p))+m[1]+3905402710&4294967295,I=u+(f<<12&4294967295|f>>>20),f=p+(d^I&(u^d))+m[2]+606105819&4294967295,p=I+(f<<17&4294967295|f>>>15),f=d+(u^p&(I^u))+m[3]+3250441966&4294967295,d=p+(f<<22&4294967295|f>>>10),f=u+(I^d&(p^I))+m[4]+4118548399&4294967295,u=d+(f<<7&4294967295|f>>>25),f=I+(p^u&(d^p))+m[5]+1200080426&4294967295,I=u+(f<<12&4294967295|f>>>20),f=p+(d^I&(u^d))+m[6]+2821735955&4294967295,p=I+(f<<17&4294967295|f>>>15),f=d+(u^p&(I^u))+m[7]+4249261313&4294967295,d=p+(f<<22&4294967295|f>>>10),f=u+(I^d&(p^I))+m[8]+1770035416&4294967295,u=d+(f<<7&4294967295|f>>>25),f=I+(p^u&(d^p))+m[9]+2336552879&4294967295,I=u+(f<<12&4294967295|f>>>20),f=p+(d^I&(u^d))+m[10]+4294925233&4294967295,p=I+(f<<17&4294967295|f>>>15),f=d+(u^p&(I^u))+m[11]+2304563134&4294967295,d=p+(f<<22&4294967295|f>>>10),f=u+(I^d&(p^I))+m[12]+1804603682&4294967295,u=d+(f<<7&4294967295|f>>>25),f=I+(p^u&(d^p))+m[13]+4254626195&4294967295,I=u+(f<<12&4294967295|f>>>20),f=p+(d^I&(u^d))+m[14]+2792965006&4294967295,p=I+(f<<17&4294967295|f>>>15),f=d+(u^p&(I^u))+m[15]+1236535329&4294967295,d=p+(f<<22&4294967295|f>>>10),f=u+(p^I&(d^p))+m[1]+4129170786&4294967295,u=d+(f<<5&4294967295|f>>>27),f=I+(d^p&(u^d))+m[6]+3225465664&4294967295,I=u+(f<<9&4294967295|f>>>23),f=p+(u^d&(I^u))+m[11]+643717713&4294967295,p=I+(f<<14&4294967295|f>>>18),f=d+(I^u&(p^I))+m[0]+3921069994&4294967295,d=p+(f<<20&4294967295|f>>>12),f=u+(p^I&(d^p))+m[5]+3593408605&4294967295,u=d+(f<<5&4294967295|f>>>27),f=I+(d^p&(u^d))+m[10]+38016083&4294967295,I=u+(f<<9&4294967295|f>>>23),f=p+(u^d&(I^u))+m[15]+3634488961&4294967295,p=I+(f<<14&4294967295|f>>>18),f=d+(I^u&(p^I))+m[4]+3889429448&4294967295,d=p+(f<<20&4294967295|f>>>12),f=u+(p^I&(d^p))+m[9]+568446438&4294967295,u=d+(f<<5&4294967295|f>>>27),f=I+(d^p&(u^d))+m[14]+3275163606&4294967295,I=u+(f<<9&4294967295|f>>>23),f=p+(u^d&(I^u))+m[3]+4107603335&4294967295,p=I+(f<<14&4294967295|f>>>18),f=d+(I^u&(p^I))+m[8]+1163531501&4294967295,d=p+(f<<20&4294967295|f>>>12),f=u+(p^I&(d^p))+m[13]+2850285829&4294967295,u=d+(f<<5&4294967295|f>>>27),f=I+(d^p&(u^d))+m[2]+4243563512&4294967295,I=u+(f<<9&4294967295|f>>>23),f=p+(u^d&(I^u))+m[7]+1735328473&4294967295,p=I+(f<<14&4294967295|f>>>18),f=d+(I^u&(p^I))+m[12]+2368359562&4294967295,d=p+(f<<20&4294967295|f>>>12),f=u+(d^p^I)+m[5]+4294588738&4294967295,u=d+(f<<4&4294967295|f>>>28),f=I+(u^d^p)+m[8]+2272392833&4294967295,I=u+(f<<11&4294967295|f>>>21),f=p+(I^u^d)+m[11]+1839030562&4294967295,p=I+(f<<16&4294967295|f>>>16),f=d+(p^I^u)+m[14]+4259657740&4294967295,d=p+(f<<23&4294967295|f>>>9),f=u+(d^p^I)+m[1]+2763975236&4294967295,u=d+(f<<4&4294967295|f>>>28),f=I+(u^d^p)+m[4]+1272893353&4294967295,I=u+(f<<11&4294967295|f>>>21),f=p+(I^u^d)+m[7]+4139469664&4294967295,p=I+(f<<16&4294967295|f>>>16),f=d+(p^I^u)+m[10]+3200236656&4294967295,d=p+(f<<23&4294967295|f>>>9),f=u+(d^p^I)+m[13]+681279174&4294967295,u=d+(f<<4&4294967295|f>>>28),f=I+(u^d^p)+m[0]+3936430074&4294967295,I=u+(f<<11&4294967295|f>>>21),f=p+(I^u^d)+m[3]+3572445317&4294967295,p=I+(f<<16&4294967295|f>>>16),f=d+(p^I^u)+m[6]+76029189&4294967295,d=p+(f<<23&4294967295|f>>>9),f=u+(d^p^I)+m[9]+3654602809&4294967295,u=d+(f<<4&4294967295|f>>>28),f=I+(u^d^p)+m[12]+3873151461&4294967295,I=u+(f<<11&4294967295|f>>>21),f=p+(I^u^d)+m[15]+530742520&4294967295,p=I+(f<<16&4294967295|f>>>16),f=d+(p^I^u)+m[2]+3299628645&4294967295,d=p+(f<<23&4294967295|f>>>9),f=u+(p^(d|~I))+m[0]+4096336452&4294967295,u=d+(f<<6&4294967295|f>>>26),f=I+(d^(u|~p))+m[7]+1126891415&4294967295,I=u+(f<<10&4294967295|f>>>22),f=p+(u^(I|~d))+m[14]+2878612391&4294967295,p=I+(f<<15&4294967295|f>>>17),f=d+(I^(p|~u))+m[5]+4237533241&4294967295,d=p+(f<<21&4294967295|f>>>11),f=u+(p^(d|~I))+m[12]+1700485571&4294967295,u=d+(f<<6&4294967295|f>>>26),f=I+(d^(u|~p))+m[3]+2399980690&4294967295,I=u+(f<<10&4294967295|f>>>22),f=p+(u^(I|~d))+m[10]+4293915773&4294967295,p=I+(f<<15&4294967295|f>>>17),f=d+(I^(p|~u))+m[1]+2240044497&4294967295,d=p+(f<<21&4294967295|f>>>11),f=u+(p^(d|~I))+m[8]+1873313359&4294967295,u=d+(f<<6&4294967295|f>>>26),f=I+(d^(u|~p))+m[15]+4264355552&4294967295,I=u+(f<<10&4294967295|f>>>22),f=p+(u^(I|~d))+m[6]+2734768916&4294967295,p=I+(f<<15&4294967295|f>>>17),f=d+(I^(p|~u))+m[13]+1309151649&4294967295,d=p+(f<<21&4294967295|f>>>11),f=u+(p^(d|~I))+m[4]+4149444226&4294967295,u=d+(f<<6&4294967295|f>>>26),f=I+(d^(u|~p))+m[11]+3174756917&4294967295,I=u+(f<<10&4294967295|f>>>22),f=p+(u^(I|~d))+m[2]+718787259&4294967295,p=I+(f<<15&4294967295|f>>>17),f=d+(I^(p|~u))+m[9]+3951481745&4294967295,g.g[0]=g.g[0]+u&4294967295,g.g[1]=g.g[1]+(p+(f<<21&4294967295|f>>>11))&4294967295,g.g[2]=g.g[2]+p&4294967295,g.g[3]=g.g[3]+I&4294967295}r.prototype.v=function(g,u){u===void 0&&(u=g.length);const d=u-this.blockSize,m=this.C;let p=this.h,I=0;for(;I<u;){if(p==0)for(;I<=d;)o(this,g,I),I+=this.blockSize;if(typeof g=="string"){for(;I<u;)if(m[p++]=g.charCodeAt(I++),p==this.blockSize){o(this,m),p=0;break}}else for(;I<u;)if(m[p++]=g[I++],p==this.blockSize){o(this,m),p=0;break}}this.h=p,this.o+=u},r.prototype.A=function(){var g=Array((this.h<56?this.blockSize:this.blockSize*2)-this.h);g[0]=128;for(var u=1;u<g.length-8;++u)g[u]=0;u=this.o*8;for(var d=g.length-8;d<g.length;++d)g[d]=u&255,u/=256;for(this.v(g),g=Array(16),u=0,d=0;d<4;++d)for(let m=0;m<32;m+=8)g[u++]=this.g[d]>>>m&255;return g};function c(g,u){var d=y;return Object.prototype.hasOwnProperty.call(d,g)?d[g]:d[g]=u(g)}function l(g,u){this.h=u;const d=[];let m=!0;for(let p=g.length-1;p>=0;p--){const I=g[p]|0;m&&I==u||(d[p]=I,m=!1)}this.g=d}var y={};function _(g){return-128<=g&&g<128?c(g,function(u){return new l([u|0],u<0?-1:0)}):new l([g|0],g<0?-1:0)}function E(g){if(isNaN(g)||!isFinite(g))return b;if(g<0)return M(E(-g));const u=[];let d=1;for(let m=0;g>=d;m++)u[m]=g/d|0,d*=4294967296;return new l(u,0)}function S(g,u){if(g.length==0)throw Error("number format error: empty string");if(u=u||10,u<2||36<u)throw Error("radix out of range: "+u);if(g.charAt(0)=="-")return M(S(g.substring(1),u));if(g.indexOf("-")>=0)throw Error('number format error: interior "-" character');const d=E(Math.pow(u,8));let m=b;for(let I=0;I<g.length;I+=8){var p=Math.min(8,g.length-I);const f=parseInt(g.substring(I,I+p),u);p<8?(p=E(Math.pow(u,p)),m=m.j(p).add(E(f))):(m=m.j(d),m=m.add(E(f)))}return m}var b=_(0),C=_(1),N=_(16777216);n=l.prototype,n.m=function(){if(U(this))return-M(this).m();let g=0,u=1;for(let d=0;d<this.g.length;d++){const m=this.i(d);g+=(m>=0?m:4294967296+m)*u,u*=4294967296}return g},n.toString=function(g){if(g=g||10,g<2||36<g)throw Error("radix out of range: "+g);if(D(this))return"0";if(U(this))return"-"+M(this).toString(g);const u=E(Math.pow(g,6));var d=this;let m="";for(;;){const p=Ke(d,u).g;d=Z(d,p.j(u));let I=((d.g.length>0?d.g[0]:d.h)>>>0).toString(g);if(d=p,D(d))return I+m;for(;I.length<6;)I="0"+I;m=I+m}},n.i=function(g){return g<0?0:g<this.g.length?this.g[g]:this.h};function D(g){if(g.h!=0)return!1;for(let u=0;u<g.g.length;u++)if(g.g[u]!=0)return!1;return!0}function U(g){return g.h==-1}n.l=function(g){return g=Z(this,g),U(g)?-1:D(g)?0:1};function M(g){const u=g.g.length,d=[];for(let m=0;m<u;m++)d[m]=~g.g[m];return new l(d,~g.h).add(C)}n.abs=function(){return U(this)?M(this):this},n.add=function(g){const u=Math.max(this.g.length,g.g.length),d=[];let m=0;for(let p=0;p<=u;p++){let I=m+(this.i(p)&65535)+(g.i(p)&65535),f=(I>>>16)+(this.i(p)>>>16)+(g.i(p)>>>16);m=f>>>16,I&=65535,f&=65535,d[p]=f<<16|I}return new l(d,d[d.length-1]&-2147483648?-1:0)};function Z(g,u){return g.add(M(u))}n.j=function(g){if(D(this)||D(g))return b;if(U(this))return U(g)?M(this).j(M(g)):M(M(this).j(g));if(U(g))return M(this.j(M(g)));if(this.l(N)<0&&g.l(N)<0)return E(this.m()*g.m());const u=this.g.length+g.g.length,d=[];for(var m=0;m<2*u;m++)d[m]=0;for(m=0;m<this.g.length;m++)for(let p=0;p<g.g.length;p++){const I=this.i(m)>>>16,f=this.i(m)&65535,V=g.i(p)>>>16,De=g.i(p)&65535;d[2*m+2*p]+=f*De,me(d,2*m+2*p),d[2*m+2*p+1]+=I*De,me(d,2*m+2*p+1),d[2*m+2*p+1]+=f*V,me(d,2*m+2*p+1),d[2*m+2*p+2]+=I*V,me(d,2*m+2*p+2)}for(g=0;g<u;g++)d[g]=d[2*g+1]<<16|d[2*g];for(g=u;g<2*u;g++)d[g]=0;return new l(d,0)};function me(g,u){for(;(g[u]&65535)!=g[u];)g[u+1]+=g[u]>>>16,g[u]&=65535,u++}function ye(g,u){this.g=g,this.h=u}function Ke(g,u){if(D(u))throw Error("division by zero");if(D(g))return new ye(b,b);if(U(g))return u=Ke(M(g),u),new ye(M(u.g),M(u.h));if(U(u))return u=Ke(g,M(u)),new ye(M(u.g),u.h);if(g.g.length>30){if(U(g)||U(u))throw Error("slowDivide_ only works with positive integers.");for(var d=C,m=u;m.l(g)<=0;)d=we(d),m=we(m);var p=q(d,1),I=q(m,1);for(m=q(m,2),d=q(d,2);!D(m);){var f=I.add(m);f.l(g)<=0&&(p=p.add(d),I=f),m=q(m,1),d=q(d,1)}return u=Z(g,p.j(u)),new ye(p,u)}for(p=b;g.l(u)>=0;){for(d=Math.max(1,Math.floor(g.m()/u.m())),m=Math.ceil(Math.log(d)/Math.LN2),m=m<=48?1:Math.pow(2,m-48),I=E(d),f=I.j(u);U(f)||f.l(g)>0;)d-=m,I=E(d),f=I.j(u);D(I)&&(I=C),p=p.add(I),g=Z(g,f)}return new ye(p,g)}n.B=function(g){return Ke(this,g).h},n.and=function(g){const u=Math.max(this.g.length,g.g.length),d=[];for(let m=0;m<u;m++)d[m]=this.i(m)&g.i(m);return new l(d,this.h&g.h)},n.or=function(g){const u=Math.max(this.g.length,g.g.length),d=[];for(let m=0;m<u;m++)d[m]=this.i(m)|g.i(m);return new l(d,this.h|g.h)},n.xor=function(g){const u=Math.max(this.g.length,g.g.length),d=[];for(let m=0;m<u;m++)d[m]=this.i(m)^g.i(m);return new l(d,this.h^g.h)};function we(g){const u=g.g.length+1,d=[];for(let m=0;m<u;m++)d[m]=g.i(m)<<1|g.i(m-1)>>>31;return new l(d,g.h)}function q(g,u){const d=u>>5;u%=32;const m=g.g.length-d,p=[];for(let I=0;I<m;I++)p[I]=u>0?g.i(I+d)>>>u|g.i(I+d+1)<<32-u:g.i(I+d);return new l(p,g.h)}r.prototype.digest=r.prototype.A,r.prototype.reset=r.prototype.u,r.prototype.update=r.prototype.v,hu=r,l.prototype.add=l.prototype.add,l.prototype.multiply=l.prototype.j,l.prototype.modulo=l.prototype.B,l.prototype.compare=l.prototype.l,l.prototype.toNumber=l.prototype.m,l.prototype.toString=l.prototype.toString,l.prototype.getBits=l.prototype.i,l.fromNumber=E,l.fromString=S,lu=l}).apply(typeof ls<"u"?ls:typeof self<"u"?self:typeof window<"u"?window:{});var Jt=typeof globalThis<"u"?globalThis:typeof window<"u"?window:typeof global<"u"?global:typeof self<"u"?self:{};/** @license
Copyright The Closure Library Authors.
SPDX-License-Identifier: Apache-2.0
*/var uu,fu,du,pu,gu,mu,yu,wu;(function(){var n,e=Object.defineProperty;function i(t){t=[typeof globalThis=="object"&&globalThis,t,typeof window=="object"&&window,typeof self=="object"&&self,typeof Jt=="object"&&Jt];for(var s=0;s<t.length;++s){var a=t[s];if(a&&a.Math==Math)return a}throw Error("Cannot find global object")}var r=i(this);function o(t,s){if(s)e:{var a=r;t=t.split(".");for(var h=0;h<t.length-1;h++){var w=t[h];if(!(w in a))break e;a=a[w]}t=t[t.length-1],h=a[t],s=s(h),s!=h&&s!=null&&e(a,t,{configurable:!0,writable:!0,value:s})}}o("Symbol.dispose",function(t){return t||Symbol("Symbol.dispose")}),o("Array.prototype.values",function(t){return t||function(){return this[Symbol.iterator]()}}),o("Object.entries",function(t){return t||function(s){var a=[],h;for(h in s)Object.prototype.hasOwnProperty.call(s,h)&&a.push([h,s[h]]);return a}});/** @license

 Copyright The Closure Library Authors.
 SPDX-License-Identifier: Apache-2.0
*/var c=c||{},l=this||self;function y(t){var s=typeof t;return s=="object"&&t!=null||s=="function"}function _(t,s,a){return t.call.apply(t.bind,arguments)}function E(t,s,a){return E=_,E.apply(null,arguments)}function S(t,s){var a=Array.prototype.slice.call(arguments,1);return function(){var h=a.slice();return h.push.apply(h,arguments),t.apply(this,h)}}function b(t,s){function a(){}a.prototype=s.prototype,t.Z=s.prototype,t.prototype=new a,t.prototype.constructor=t,t.Ob=function(h,w,v){for(var T=Array(arguments.length-2),P=2;P<arguments.length;P++)T[P-2]=arguments[P];return s.prototype[w].apply(h,T)}}var C=typeof AsyncContext<"u"&&typeof AsyncContext.Snapshot=="function"?t=>t&&AsyncContext.Snapshot.wrap(t):t=>t;function N(t){const s=t.length;if(s>0){const a=Array(s);for(let h=0;h<s;h++)a[h]=t[h];return a}return[]}function D(t,s){for(let h=1;h<arguments.length;h++){const w=arguments[h];var a=typeof w;if(a=a!="object"?a:w?Array.isArray(w)?"array":a:"null",a=="array"||a=="object"&&typeof w.length=="number"){a=t.length||0;const v=w.length||0;t.length=a+v;for(let T=0;T<v;T++)t[a+T]=w[T]}else t.push(w)}}class U{constructor(s,a){this.i=s,this.j=a,this.h=0,this.g=null}get(){let s;return this.h>0?(this.h--,s=this.g,this.g=s.next,s.next=null):s=this.i(),s}}function M(t){l.setTimeout(()=>{throw t},0)}function Z(){var t=g;let s=null;return t.g&&(s=t.g,t.g=t.g.next,t.g||(t.h=null),s.next=null),s}class me{constructor(){this.h=this.g=null}add(s,a){const h=ye.get();h.set(s,a),this.h?this.h.next=h:this.g=h,this.h=h}}var ye=new U(()=>new Ke,t=>t.reset());class Ke{constructor(){this.next=this.g=this.h=null}set(s,a){this.h=s,this.g=a,this.next=null}reset(){this.next=this.g=this.h=null}}let we,q=!1,g=new me,u=()=>{const t=Promise.resolve(void 0);we=()=>{t.then(d)}};function d(){for(var t;t=Z();){try{t.h.call(t.g)}catch(a){M(a)}var s=ye;s.j(t),s.h<100&&(s.h++,t.next=s.g,s.g=t)}q=!1}function m(){this.u=this.u,this.C=this.C}m.prototype.u=!1,m.prototype.dispose=function(){this.u||(this.u=!0,this.N())},m.prototype[Symbol.dispose]=function(){this.dispose()},m.prototype.N=function(){if(this.C)for(;this.C.length;)this.C.shift()()};function p(t,s){this.type=t,this.g=this.target=s,this.defaultPrevented=!1}p.prototype.h=function(){this.defaultPrevented=!0};var I=function(){if(!l.addEventListener||!Object.defineProperty)return!1;var t=!1,s=Object.defineProperty({},"passive",{get:function(){t=!0}});try{const a=()=>{};l.addEventListener("test",a,s),l.removeEventListener("test",a,s)}catch{}return t}();function f(t){return/^[\s\xa0]*$/.test(t)}function V(t,s){p.call(this,t?t.type:""),this.relatedTarget=this.g=this.target=null,this.button=this.screenY=this.screenX=this.clientY=this.clientX=0,this.key="",this.metaKey=this.shiftKey=this.altKey=this.ctrlKey=!1,this.state=null,this.pointerId=0,this.pointerType="",this.i=null,t&&this.init(t,s)}b(V,p),V.prototype.init=function(t,s){const a=this.type=t.type,h=t.changedTouches&&t.changedTouches.length?t.changedTouches[0]:null;this.target=t.target||t.srcElement,this.g=s,s=t.relatedTarget,s||(a=="mouseover"?s=t.fromElement:a=="mouseout"&&(s=t.toElement)),this.relatedTarget=s,h?(this.clientX=h.clientX!==void 0?h.clientX:h.pageX,this.clientY=h.clientY!==void 0?h.clientY:h.pageY,this.screenX=h.screenX||0,this.screenY=h.screenY||0):(this.clientX=t.clientX!==void 0?t.clientX:t.pageX,this.clientY=t.clientY!==void 0?t.clientY:t.pageY,this.screenX=t.screenX||0,this.screenY=t.screenY||0),this.button=t.button,this.key=t.key||"",this.ctrlKey=t.ctrlKey,this.altKey=t.altKey,this.shiftKey=t.shiftKey,this.metaKey=t.metaKey,this.pointerId=t.pointerId||0,this.pointerType=t.pointerType,this.state=t.state,this.i=t,t.defaultPrevented&&V.Z.h.call(this)},V.prototype.h=function(){V.Z.h.call(this);const t=this.i;t.preventDefault?t.preventDefault():t.returnValue=!1};var De="closure_listenable_"+(Math.random()*1e6|0),jo=0;function Bo(t,s,a,h,w){this.listener=t,this.proxy=null,this.src=s,this.type=a,this.capture=!!h,this.ha=w,this.key=++jo,this.da=this.fa=!1}function Dt(t){t.da=!0,t.listener=null,t.proxy=null,t.src=null,t.ha=null}function Nt(t,s,a){for(const h in t)s.call(a,t[h],h,t)}function Ho(t,s){for(const a in t)s.call(void 0,t[a],a,t)}function ki(t){const s={};for(const a in t)s[a]=t[a];return s}const Oi="constructor hasOwnProperty isPrototypeOf propertyIsEnumerable toLocaleString toString valueOf".split(" ");function Di(t,s){let a,h;for(let w=1;w<arguments.length;w++){h=arguments[w];for(a in h)t[a]=h[a];for(let v=0;v<Oi.length;v++)a=Oi[v],Object.prototype.hasOwnProperty.call(h,a)&&(t[a]=h[a])}}function Lt(t){this.src=t,this.g={},this.h=0}Lt.prototype.add=function(t,s,a,h,w){const v=t.toString();t=this.g[v],t||(t=this.g[v]=[],this.h++);const T=En(t,s,h,w);return T>-1?(s=t[T],a||(s.fa=!1)):(s=new Bo(s,this.src,v,!!h,w),s.fa=a,t.push(s)),s};function vn(t,s){const a=s.type;if(a in t.g){var h=t.g[a],w=Array.prototype.indexOf.call(h,s,void 0),v;(v=w>=0)&&Array.prototype.splice.call(h,w,1),v&&(Dt(s),t.g[a].length==0&&(delete t.g[a],t.h--))}}function En(t,s,a,h){for(let w=0;w<t.length;++w){const v=t[w];if(!v.da&&v.listener==s&&v.capture==!!a&&v.ha==h)return w}return-1}var Tn="closure_lm_"+(Math.random()*1e6|0),bn={};function Ni(t,s,a,h,w){if(Array.isArray(s)){for(let v=0;v<s.length;v++)Ni(t,s[v],a,h,w);return null}return a=Ui(a),t&&t[De]?t.J(s,a,y(h)?!!h.capture:!1,w):$o(t,s,a,!1,h,w)}function $o(t,s,a,h,w,v){if(!s)throw Error("Invalid event type");const T=y(w)?!!w.capture:!!w;let P=An(t);if(P||(t[Tn]=P=new Lt(t)),a=P.add(s,a,h,T,v),a.proxy)return a;if(h=Vo(),a.proxy=h,h.src=t,h.listener=a,t.addEventListener)I||(w=T),w===void 0&&(w=!1),t.addEventListener(s.toString(),h,w);else if(t.attachEvent)t.attachEvent(Mi(s.toString()),h);else if(t.addListener&&t.removeListener)t.addListener(h);else throw Error("addEventListener and attachEvent are unavailable.");return a}function Vo(){function t(a){return s.call(t.src,t.listener,a)}const s=Wo;return t}function Li(t,s,a,h,w){if(Array.isArray(s))for(var v=0;v<s.length;v++)Li(t,s[v],a,h,w);else h=y(h)?!!h.capture:!!h,a=Ui(a),t&&t[De]?(t=t.i,v=String(s).toString(),v in t.g&&(s=t.g[v],a=En(s,a,h,w),a>-1&&(Dt(s[a]),Array.prototype.splice.call(s,a,1),s.length==0&&(delete t.g[v],t.h--)))):t&&(t=An(t))&&(s=t.g[s.toString()],t=-1,s&&(t=En(s,a,h,w)),(a=t>-1?s[t]:null)&&Sn(a))}function Sn(t){if(typeof t!="number"&&t&&!t.da){var s=t.src;if(s&&s[De])vn(s.i,t);else{var a=t.type,h=t.proxy;s.removeEventListener?s.removeEventListener(a,h,t.capture):s.detachEvent?s.detachEvent(Mi(a),h):s.addListener&&s.removeListener&&s.removeListener(h),(a=An(s))?(vn(a,t),a.h==0&&(a.src=null,s[Tn]=null)):Dt(t)}}}function Mi(t){return t in bn?bn[t]:bn[t]="on"+t}function Wo(t,s){if(t.da)t=!0;else{s=new V(s,this);const a=t.listener,h=t.ha||t.src;t.fa&&Sn(t),t=a.call(h,s)}return t}function An(t){return t=t[Tn],t instanceof Lt?t:null}var Cn="__closure_events_fn_"+(Math.random()*1e9>>>0);function Ui(t){return typeof t=="function"?t:(t[Cn]||(t[Cn]=function(s){return t.handleEvent(s)}),t[Cn])}function j(){m.call(this),this.i=new Lt(this),this.M=this,this.G=null}b(j,m),j.prototype[De]=!0,j.prototype.removeEventListener=function(t,s,a,h){Li(this,t,s,a,h)};function B(t,s){var a,h=t.G;if(h)for(a=[];h;h=h.G)a.push(h);if(t=t.M,h=s.type||s,typeof s=="string")s=new p(s,t);else if(s instanceof p)s.target=s.target||t;else{var w=s;s=new p(h,t),Di(s,w)}w=!0;let v,T;if(a)for(T=a.length-1;T>=0;T--)v=s.g=a[T],w=Mt(v,h,!0,s)&&w;if(v=s.g=t,w=Mt(v,h,!0,s)&&w,w=Mt(v,h,!1,s)&&w,a)for(T=0;T<a.length;T++)v=s.g=a[T],w=Mt(v,h,!1,s)&&w}j.prototype.N=function(){if(j.Z.N.call(this),this.i){var t=this.i;for(const s in t.g){const a=t.g[s];for(let h=0;h<a.length;h++)Dt(a[h]);delete t.g[s],t.h--}}this.G=null},j.prototype.J=function(t,s,a,h){return this.i.add(String(t),s,!1,a,h)},j.prototype.K=function(t,s,a,h){return this.i.add(String(t),s,!0,a,h)};function Mt(t,s,a,h){if(s=t.i.g[String(s)],!s)return!0;s=s.concat();let w=!0;for(let v=0;v<s.length;++v){const T=s[v];if(T&&!T.da&&T.capture==a){const P=T.listener,x=T.ha||T.src;T.fa&&vn(t.i,T),w=P.call(x,h)!==!1&&w}}return w&&!h.defaultPrevented}function zo(t,s){if(typeof t!="function")if(t&&typeof t.handleEvent=="function")t=E(t.handleEvent,t);else throw Error("Invalid listener argument");return Number(s)>2147483647?-1:l.setTimeout(t,s||0)}function xi(t){t.g=zo(()=>{t.g=null,t.i&&(t.i=!1,xi(t))},t.l);const s=t.h;t.h=null,t.m.apply(null,s)}class Go extends m{constructor(s,a){super(),this.m=s,this.l=a,this.h=null,this.i=!1,this.g=null}j(s){this.h=arguments,this.g?this.i=!0:xi(this)}N(){super.N(),this.g&&(l.clearTimeout(this.g),this.g=null,this.i=!1,this.h=null)}}function rt(t){m.call(this),this.h=t,this.g={}}b(rt,m);var Fi=[];function ji(t){Nt(t.g,function(s,a){this.g.hasOwnProperty(a)&&Sn(s)},t),t.g={}}rt.prototype.N=function(){rt.Z.N.call(this),ji(this)},rt.prototype.handleEvent=function(){throw Error("EventHandler.handleEvent not implemented")};var Pn=l.JSON.stringify,qo=l.JSON.parse,Ko=class{stringify(t){return l.JSON.stringify(t,void 0)}parse(t){return l.JSON.parse(t,void 0)}};function Bi(){}function Hi(){}var st={OPEN:"a",hb:"b",ERROR:"c",tb:"d"};function Rn(){p.call(this,"d")}b(Rn,p);function kn(){p.call(this,"c")}b(kn,p);var Ne={},$i=null;function Ut(){return $i=$i||new j}Ne.Ia="serverreachability";function Vi(t){p.call(this,Ne.Ia,t)}b(Vi,p);function ot(t){const s=Ut();B(s,new Vi(s))}Ne.STAT_EVENT="statevent";function Wi(t,s){p.call(this,Ne.STAT_EVENT,t),this.stat=s}b(Wi,p);function H(t){const s=Ut();B(s,new Wi(s,t))}Ne.Ja="timingevent";function zi(t,s){p.call(this,Ne.Ja,t),this.size=s}b(zi,p);function at(t,s){if(typeof t!="function")throw Error("Fn must not be null and must be a function");return l.setTimeout(function(){t()},s)}function ct(){this.g=!0}ct.prototype.ua=function(){this.g=!1};function Jo(t,s,a,h,w,v){t.info(function(){if(t.g)if(v){var T="",P=v.split("&");for(let R=0;R<P.length;R++){var x=P[R].split("=");if(x.length>1){const F=x[0];x=x[1];const te=F.split("_");T=te.length>=2&&te[1]=="type"?T+(F+"="+x+"&"):T+(F+"=redacted&")}}}else T=null;else T=v;return"XMLHTTP REQ ("+h+") [attempt "+w+"]: "+s+`
`+a+`
`+T})}function Yo(t,s,a,h,w,v,T){t.info(function(){return"XMLHTTP RESP ("+h+") [ attempt "+w+"]: "+s+`
`+a+`
`+v+" "+T})}function Je(t,s,a,h){t.info(function(){return"XMLHTTP TEXT ("+s+"): "+Qo(t,a)+(h?" "+h:"")})}function Xo(t,s){t.info(function(){return"TIMEOUT: "+s})}ct.prototype.info=function(){};function Qo(t,s){if(!t.g)return s;if(!s)return null;try{const v=JSON.parse(s);if(v){for(t=0;t<v.length;t++)if(Array.isArray(v[t])){var a=v[t];if(!(a.length<2)){var h=a[1];if(Array.isArray(h)&&!(h.length<1)){var w=h[0];if(w!="noop"&&w!="stop"&&w!="close")for(let T=1;T<h.length;T++)h[T]=""}}}}return Pn(v)}catch{return s}}var xt={NO_ERROR:0,cb:1,qb:2,pb:3,kb:4,ob:5,rb:6,Ga:7,TIMEOUT:8,ub:9},Gi={ib:"complete",Fb:"success",ERROR:"error",Ga:"abort",xb:"ready",yb:"readystatechange",TIMEOUT:"timeout",sb:"incrementaldata",wb:"progress",lb:"downloadprogress",Nb:"uploadprogress"},qi;function On(){}b(On,Bi),On.prototype.g=function(){return new XMLHttpRequest},qi=new On;function lt(t){return encodeURIComponent(String(t))}function Zo(t){var s=1;t=t.split(":");const a=[];for(;s>0&&t.length;)a.push(t.shift()),s--;return t.length&&a.push(t.join(":")),a}function Ie(t,s,a,h){this.j=t,this.i=s,this.l=a,this.S=h||1,this.V=new rt(this),this.H=45e3,this.J=null,this.o=!1,this.u=this.B=this.A=this.M=this.F=this.T=this.D=null,this.G=[],this.g=null,this.C=0,this.m=this.v=null,this.X=-1,this.K=!1,this.P=0,this.O=null,this.W=this.L=this.U=this.R=!1,this.h=new Ki}function Ki(){this.i=null,this.g="",this.h=!1}var Ji={},Dn={};function Nn(t,s,a){t.M=1,t.A=jt(ee(s)),t.u=a,t.R=!0,Yi(t,null)}function Yi(t,s){t.F=Date.now(),Ft(t),t.B=ee(t.A);var a=t.B,h=t.S;Array.isArray(h)||(h=[String(h)]),lr(a.i,"t",h),t.C=0,a=t.j.L,t.h=new Ki,t.g=Cr(t.j,a?s:null,!t.u),t.P>0&&(t.O=new Go(E(t.Y,t,t.g),t.P)),s=t.V,a=t.g,h=t.ba;var w="readystatechange";Array.isArray(w)||(w&&(Fi[0]=w.toString()),w=Fi);for(let v=0;v<w.length;v++){const T=Ni(a,w[v],h||s.handleEvent,!1,s.h||s);if(!T)break;s.g[T.key]=T}s=t.J?ki(t.J):{},t.u?(t.v||(t.v="POST"),s["Content-Type"]="application/x-www-form-urlencoded",t.g.ea(t.B,t.v,t.u,s)):(t.v="GET",t.g.ea(t.B,t.v,null,s)),ot(),Jo(t.i,t.v,t.B,t.l,t.S,t.u)}Ie.prototype.ba=function(t){t=t.target;const s=this.O;s&&Ee(t)==3?s.j():this.Y(t)},Ie.prototype.Y=function(t){try{if(t==this.g)e:{const P=Ee(this.g),x=this.g.ya(),R=this.g.ca();if(!(P<3)&&(P!=3||this.g&&(this.h.h||this.g.la()||mr(this.g)))){this.K||P!=4||x==7||(x==8||R<=0?ot(3):ot(2)),Ln(this);var s=this.g.ca();this.X=s;var a=ea(this);if(this.o=s==200,Yo(this.i,this.v,this.B,this.l,this.S,P,s),this.o){if(this.U&&!this.L){t:{if(this.g){var h,w=this.g;if((h=w.g?w.g.getResponseHeader("X-HTTP-Initial-Response"):null)&&!f(h)){var v=h;break t}}v=null}if(t=v)Je(this.i,this.l,t,"Initial handshake response via X-HTTP-Initial-Response"),this.L=!0,Mn(this,t);else{this.o=!1,this.m=3,H(12),Le(this),ht(this);break e}}if(this.R){t=!0;let F;for(;!this.K&&this.C<a.length;)if(F=ta(this,a),F==Dn){P==4&&(this.m=4,H(14),t=!1),Je(this.i,this.l,null,"[Incomplete Response]");break}else if(F==Ji){this.m=4,H(15),Je(this.i,this.l,a,"[Invalid Chunk]"),t=!1;break}else Je(this.i,this.l,F,null),Mn(this,F);if(Xi(this)&&this.C!=0&&(this.h.g=this.h.g.slice(this.C),this.C=0),P!=4||a.length!=0||this.h.h||(this.m=1,H(16),t=!1),this.o=this.o&&t,!t)Je(this.i,this.l,a,"[Invalid Chunked Response]"),Le(this),ht(this);else if(a.length>0&&!this.W){this.W=!0;var T=this.j;T.g==this&&T.aa&&!T.P&&(T.j.info("Great, no buffering proxy detected. Bytes received: "+a.length),Vn(T),T.P=!0,H(11))}}else Je(this.i,this.l,a,null),Mn(this,a);P==4&&Le(this),this.o&&!this.K&&(P==4?Tr(this.j,this):(this.o=!1,Ft(this)))}else ga(this.g),s==400&&a.indexOf("Unknown SID")>0?(this.m=3,H(12)):(this.m=0,H(13)),Le(this),ht(this)}}}catch{}finally{}};function ea(t){if(!Xi(t))return t.g.la();const s=mr(t.g);if(s==="")return"";let a="";const h=s.length,w=Ee(t.g)==4;if(!t.h.i){if(typeof TextDecoder>"u")return Le(t),ht(t),"";t.h.i=new l.TextDecoder}for(let v=0;v<h;v++)t.h.h=!0,a+=t.h.i.decode(s[v],{stream:!(w&&v==h-1)});return s.length=0,t.h.g+=a,t.C=0,t.h.g}function Xi(t){return t.g?t.v=="GET"&&t.M!=2&&t.j.Aa:!1}function ta(t,s){var a=t.C,h=s.indexOf(`
`,a);return h==-1?Dn:(a=Number(s.substring(a,h)),isNaN(a)?Ji:(h+=1,h+a>s.length?Dn:(s=s.slice(h,h+a),t.C=h+a,s)))}Ie.prototype.cancel=function(){this.K=!0,Le(this)};function Ft(t){t.T=Date.now()+t.H,Qi(t,t.H)}function Qi(t,s){if(t.D!=null)throw Error("WatchDog timer not null");t.D=at(E(t.aa,t),s)}function Ln(t){t.D&&(l.clearTimeout(t.D),t.D=null)}Ie.prototype.aa=function(){this.D=null;const t=Date.now();t-this.T>=0?(Xo(this.i,this.B),this.M!=2&&(ot(),H(17)),Le(this),this.m=2,ht(this)):Qi(this,this.T-t)};function ht(t){t.j.I==0||t.K||Tr(t.j,t)}function Le(t){Ln(t);var s=t.O;s&&typeof s.dispose=="function"&&s.dispose(),t.O=null,ji(t.V),t.g&&(s=t.g,t.g=null,s.abort(),s.dispose())}function Mn(t,s){try{var a=t.j;if(a.I!=0&&(a.g==t||Un(a.h,t))){if(!t.L&&Un(a.h,t)&&a.I==3){try{var h=a.Ba.g.parse(s)}catch{h=null}if(Array.isArray(h)&&h.length==3){var w=h;if(w[0]==0){e:if(!a.v){if(a.g)if(a.g.F+3e3<t.F)Wt(a),$t(a);else break e;$n(a),H(18)}}else a.xa=w[1],0<a.xa-a.K&&w[2]<37500&&a.F&&a.A==0&&!a.C&&(a.C=at(E(a.Va,a),6e3));tr(a.h)<=1&&a.ta&&(a.ta=void 0)}else Ue(a,11)}else if((t.L||a.g==t)&&Wt(a),!f(s))for(w=a.Ba.g.parse(s),s=0;s<w.length;s++){let R=w[s];const F=R[0];if(!(F<=a.K))if(a.K=F,R=R[1],a.I==2)if(R[0]=="c"){a.M=R[1],a.ba=R[2];const te=R[3];te!=null&&(a.ka=te,a.j.info("VER="+a.ka));const xe=R[4];xe!=null&&(a.za=xe,a.j.info("SVER="+a.za));const Te=R[5];Te!=null&&typeof Te=="number"&&Te>0&&(h=1.5*Te,a.O=h,a.j.info("backChannelRequestTimeoutMs_="+h)),h=a;const be=t.g;if(be){const Gt=be.g?be.g.getResponseHeader("X-Client-Wire-Protocol"):null;if(Gt){var v=h.h;v.g||Gt.indexOf("spdy")==-1&&Gt.indexOf("quic")==-1&&Gt.indexOf("h2")==-1||(v.j=v.l,v.g=new Set,v.h&&(xn(v,v.h),v.h=null))}if(h.G){const Wn=be.g?be.g.getResponseHeader("X-HTTP-Session-Id"):null;Wn&&(h.wa=Wn,O(h.J,h.G,Wn))}}a.I=3,a.l&&a.l.ra(),a.aa&&(a.T=Date.now()-t.F,a.j.info("Handshake RTT: "+a.T+"ms")),h=a;var T=t;if(h.na=Ar(h,h.L?h.ba:null,h.W),T.L){nr(h.h,T);var P=T,x=h.O;x&&(P.H=x),P.D&&(Ln(P),Ft(P)),h.g=T}else vr(h);a.i.length>0&&Vt(a)}else R[0]!="stop"&&R[0]!="close"||Ue(a,7);else a.I==3&&(R[0]=="stop"||R[0]=="close"?R[0]=="stop"?Ue(a,7):Hn(a):R[0]!="noop"&&a.l&&a.l.qa(R),a.A=0)}}ot(4)}catch{}}var na=class{constructor(t,s){this.g=t,this.map=s}};function Zi(t){this.l=t||10,l.PerformanceNavigationTiming?(t=l.performance.getEntriesByType("navigation"),t=t.length>0&&(t[0].nextHopProtocol=="hq"||t[0].nextHopProtocol=="h2")):t=!!(l.chrome&&l.chrome.loadTimes&&l.chrome.loadTimes()&&l.chrome.loadTimes().wasFetchedViaSpdy),this.j=t?this.l:1,this.g=null,this.j>1&&(this.g=new Set),this.h=null,this.i=[]}function er(t){return t.h?!0:t.g?t.g.size>=t.j:!1}function tr(t){return t.h?1:t.g?t.g.size:0}function Un(t,s){return t.h?t.h==s:t.g?t.g.has(s):!1}function xn(t,s){t.g?t.g.add(s):t.h=s}function nr(t,s){t.h&&t.h==s?t.h=null:t.g&&t.g.has(s)&&t.g.delete(s)}Zi.prototype.cancel=function(){if(this.i=ir(this),this.h)this.h.cancel(),this.h=null;else if(this.g&&this.g.size!==0){for(const t of this.g.values())t.cancel();this.g.clear()}};function ir(t){if(t.h!=null)return t.i.concat(t.h.G);if(t.g!=null&&t.g.size!==0){let s=t.i;for(const a of t.g.values())s=s.concat(a.G);return s}return N(t.i)}var rr=RegExp("^(?:([^:/?#.]+):)?(?://(?:([^\\\\/?#]*)@)?([^\\\\/?#]*?)(?::([0-9]+))?(?=[\\\\/?#]|$))?([^?#]+)?(?:\\?([^#]*))?(?:#([\\s\\S]*))?$");function ia(t,s){if(t){t=t.split("&");for(let a=0;a<t.length;a++){const h=t[a].indexOf("=");let w,v=null;h>=0?(w=t[a].substring(0,h),v=t[a].substring(h+1)):w=t[a],s(w,v?decodeURIComponent(v.replace(/\+/g," ")):"")}}}function _e(t){this.g=this.o=this.j="",this.u=null,this.m=this.h="",this.l=!1;let s;t instanceof _e?(this.l=t.l,ut(this,t.j),this.o=t.o,this.g=t.g,ft(this,t.u),this.h=t.h,Fn(this,hr(t.i)),this.m=t.m):t&&(s=String(t).match(rr))?(this.l=!1,ut(this,s[1]||"",!0),this.o=dt(s[2]||""),this.g=dt(s[3]||"",!0),ft(this,s[4]),this.h=dt(s[5]||"",!0),Fn(this,s[6]||"",!0),this.m=dt(s[7]||"")):(this.l=!1,this.i=new gt(null,this.l))}_e.prototype.toString=function(){const t=[];var s=this.j;s&&t.push(pt(s,sr,!0),":");var a=this.g;return(a||s=="file")&&(t.push("//"),(s=this.o)&&t.push(pt(s,sr,!0),"@"),t.push(lt(a).replace(/%25([0-9a-fA-F]{2})/g,"%$1")),a=this.u,a!=null&&t.push(":",String(a))),(a=this.h)&&(this.g&&a.charAt(0)!="/"&&t.push("/"),t.push(pt(a,a.charAt(0)=="/"?oa:sa,!0))),(a=this.i.toString())&&t.push("?",a),(a=this.m)&&t.push("#",pt(a,ca)),t.join("")},_e.prototype.resolve=function(t){const s=ee(this);let a=!!t.j;a?ut(s,t.j):a=!!t.o,a?s.o=t.o:a=!!t.g,a?s.g=t.g:a=t.u!=null;var h=t.h;if(a)ft(s,t.u);else if(a=!!t.h){if(h.charAt(0)!="/")if(this.g&&!this.h)h="/"+h;else{var w=s.h.lastIndexOf("/");w!=-1&&(h=s.h.slice(0,w+1)+h)}if(w=h,w==".."||w==".")h="";else if(w.indexOf("./")!=-1||w.indexOf("/.")!=-1){h=w.lastIndexOf("/",0)==0,w=w.split("/");const v=[];for(let T=0;T<w.length;){const P=w[T++];P=="."?h&&T==w.length&&v.push(""):P==".."?((v.length>1||v.length==1&&v[0]!="")&&v.pop(),h&&T==w.length&&v.push("")):(v.push(P),h=!0)}h=v.join("/")}else h=w}return a?s.h=h:a=t.i.toString()!=="",a?Fn(s,hr(t.i)):a=!!t.m,a&&(s.m=t.m),s};function ee(t){return new _e(t)}function ut(t,s,a){t.j=a?dt(s,!0):s,t.j&&(t.j=t.j.replace(/:$/,""))}function ft(t,s){if(s){if(s=Number(s),isNaN(s)||s<0)throw Error("Bad port number "+s);t.u=s}else t.u=null}function Fn(t,s,a){s instanceof gt?(t.i=s,la(t.i,t.l)):(a||(s=pt(s,aa)),t.i=new gt(s,t.l))}function O(t,s,a){t.i.set(s,a)}function jt(t){return O(t,"zx",Math.floor(Math.random()*2147483648).toString(36)+Math.abs(Math.floor(Math.random()*2147483648)^Date.now()).toString(36)),t}function dt(t,s){return t?s?decodeURI(t.replace(/%25/g,"%2525")):decodeURIComponent(t):""}function pt(t,s,a){return typeof t=="string"?(t=encodeURI(t).replace(s,ra),a&&(t=t.replace(/%25([0-9a-fA-F]{2})/g,"%$1")),t):null}function ra(t){return t=t.charCodeAt(0),"%"+(t>>4&15).toString(16)+(t&15).toString(16)}var sr=/[#\/\?@]/g,sa=/[#\?:]/g,oa=/[#\?]/g,aa=/[#\?@]/g,ca=/#/g;function gt(t,s){this.h=this.g=null,this.i=t||null,this.j=!!s}function Me(t){t.g||(t.g=new Map,t.h=0,t.i&&ia(t.i,function(s,a){t.add(decodeURIComponent(s.replace(/\+/g," ")),a)}))}n=gt.prototype,n.add=function(t,s){Me(this),this.i=null,t=Ye(this,t);let a=this.g.get(t);return a||this.g.set(t,a=[]),a.push(s),this.h+=1,this};function or(t,s){Me(t),s=Ye(t,s),t.g.has(s)&&(t.i=null,t.h-=t.g.get(s).length,t.g.delete(s))}function ar(t,s){return Me(t),s=Ye(t,s),t.g.has(s)}n.forEach=function(t,s){Me(this),this.g.forEach(function(a,h){a.forEach(function(w){t.call(s,w,h,this)},this)},this)};function cr(t,s){Me(t);let a=[];if(typeof s=="string")ar(t,s)&&(a=a.concat(t.g.get(Ye(t,s))));else for(t=Array.from(t.g.values()),s=0;s<t.length;s++)a=a.concat(t[s]);return a}n.set=function(t,s){return Me(this),this.i=null,t=Ye(this,t),ar(this,t)&&(this.h-=this.g.get(t).length),this.g.set(t,[s]),this.h+=1,this},n.get=function(t,s){return t?(t=cr(this,t),t.length>0?String(t[0]):s):s};function lr(t,s,a){or(t,s),a.length>0&&(t.i=null,t.g.set(Ye(t,s),N(a)),t.h+=a.length)}n.toString=function(){if(this.i)return this.i;if(!this.g)return"";const t=[],s=Array.from(this.g.keys());for(let h=0;h<s.length;h++){var a=s[h];const w=lt(a);a=cr(this,a);for(let v=0;v<a.length;v++){let T=w;a[v]!==""&&(T+="="+lt(a[v])),t.push(T)}}return this.i=t.join("&")};function hr(t){const s=new gt;return s.i=t.i,t.g&&(s.g=new Map(t.g),s.h=t.h),s}function Ye(t,s){return s=String(s),t.j&&(s=s.toLowerCase()),s}function la(t,s){s&&!t.j&&(Me(t),t.i=null,t.g.forEach(function(a,h){const w=h.toLowerCase();h!=w&&(or(this,h),lr(this,w,a))},t)),t.j=s}function ha(t,s){const a=new ct;if(l.Image){const h=new Image;h.onload=S(ve,a,"TestLoadImage: loaded",!0,s,h),h.onerror=S(ve,a,"TestLoadImage: error",!1,s,h),h.onabort=S(ve,a,"TestLoadImage: abort",!1,s,h),h.ontimeout=S(ve,a,"TestLoadImage: timeout",!1,s,h),l.setTimeout(function(){h.ontimeout&&h.ontimeout()},1e4),h.src=t}else s(!1)}function ua(t,s){const a=new ct,h=new AbortController,w=setTimeout(()=>{h.abort(),ve(a,"TestPingServer: timeout",!1,s)},1e4);fetch(t,{signal:h.signal}).then(v=>{clearTimeout(w),v.ok?ve(a,"TestPingServer: ok",!0,s):ve(a,"TestPingServer: server error",!1,s)}).catch(()=>{clearTimeout(w),ve(a,"TestPingServer: error",!1,s)})}function ve(t,s,a,h,w){try{w&&(w.onload=null,w.onerror=null,w.onabort=null,w.ontimeout=null),h(a)}catch{}}function fa(){this.g=new Ko}function jn(t){this.i=t.Sb||null,this.h=t.ab||!1}b(jn,Bi),jn.prototype.g=function(){return new Bt(this.i,this.h)};function Bt(t,s){j.call(this),this.H=t,this.o=s,this.m=void 0,this.status=this.readyState=0,this.responseType=this.responseText=this.response=this.statusText="",this.onreadystatechange=null,this.A=new Headers,this.h=null,this.F="GET",this.D="",this.g=!1,this.B=this.j=this.l=null,this.v=new AbortController}b(Bt,j),n=Bt.prototype,n.open=function(t,s){if(this.readyState!=0)throw this.abort(),Error("Error reopening a connection");this.F=t,this.D=s,this.readyState=1,yt(this)},n.send=function(t){if(this.readyState!=1)throw this.abort(),Error("need to call open() first. ");if(this.v.signal.aborted)throw this.abort(),Error("Request was aborted.");this.g=!0;const s={headers:this.A,method:this.F,credentials:this.m,cache:void 0,signal:this.v.signal};t&&(s.body=t),(this.H||l).fetch(new Request(this.D,s)).then(this.Pa.bind(this),this.ga.bind(this))},n.abort=function(){this.response=this.responseText="",this.A=new Headers,this.status=0,this.v.abort(),this.j&&this.j.cancel("Request was aborted.").catch(()=>{}),this.readyState>=1&&this.g&&this.readyState!=4&&(this.g=!1,mt(this)),this.readyState=0},n.Pa=function(t){if(this.g&&(this.l=t,this.h||(this.status=this.l.status,this.statusText=this.l.statusText,this.h=t.headers,this.readyState=2,yt(this)),this.g&&(this.readyState=3,yt(this),this.g)))if(this.responseType==="arraybuffer")t.arrayBuffer().then(this.Na.bind(this),this.ga.bind(this));else if(typeof l.ReadableStream<"u"&&"body"in t){if(this.j=t.body.getReader(),this.o){if(this.responseType)throw Error('responseType must be empty for "streamBinaryChunks" mode responses.');this.response=[]}else this.response=this.responseText="",this.B=new TextDecoder;ur(this)}else t.text().then(this.Oa.bind(this),this.ga.bind(this))};function ur(t){t.j.read().then(t.Ma.bind(t)).catch(t.ga.bind(t))}n.Ma=function(t){if(this.g){if(this.o&&t.value)this.response.push(t.value);else if(!this.o){var s=t.value?t.value:new Uint8Array(0);(s=this.B.decode(s,{stream:!t.done}))&&(this.response=this.responseText+=s)}t.done?mt(this):yt(this),this.readyState==3&&ur(this)}},n.Oa=function(t){this.g&&(this.response=this.responseText=t,mt(this))},n.Na=function(t){this.g&&(this.response=t,mt(this))},n.ga=function(){this.g&&mt(this)};function mt(t){t.readyState=4,t.l=null,t.j=null,t.B=null,yt(t)}n.setRequestHeader=function(t,s){this.A.append(t,s)},n.getResponseHeader=function(t){return this.h&&this.h.get(t.toLowerCase())||""},n.getAllResponseHeaders=function(){if(!this.h)return"";const t=[],s=this.h.entries();for(var a=s.next();!a.done;)a=a.value,t.push(a[0]+": "+a[1]),a=s.next();return t.join(`\r
`)};function yt(t){t.onreadystatechange&&t.onreadystatechange.call(t)}Object.defineProperty(Bt.prototype,"withCredentials",{get:function(){return this.m==="include"},set:function(t){this.m=t?"include":"same-origin"}});function fr(t){let s="";return Nt(t,function(a,h){s+=h,s+=":",s+=a,s+=`\r
`}),s}function Bn(t,s,a){e:{for(h in a){var h=!1;break e}h=!0}h||(a=fr(a),typeof t=="string"?a!=null&&lt(a):O(t,s,a))}function L(t){j.call(this),this.headers=new Map,this.L=t||null,this.h=!1,this.g=null,this.D="",this.o=0,this.l="",this.j=this.B=this.v=this.A=!1,this.m=null,this.F="",this.H=!1}b(L,j);var da=/^https?$/i,pa=["POST","PUT"];n=L.prototype,n.Fa=function(t){this.H=t},n.ea=function(t,s,a,h){if(this.g)throw Error("[goog.net.XhrIo] Object is active with another request="+this.D+"; newUri="+t);s=s?s.toUpperCase():"GET",this.D=t,this.l="",this.o=0,this.A=!1,this.h=!0,this.g=this.L?this.L.g():qi.g(),this.g.onreadystatechange=C(E(this.Ca,this));try{this.B=!0,this.g.open(s,String(t),!0),this.B=!1}catch(v){dr(this,v);return}if(t=a||"",a=new Map(this.headers),h)if(Object.getPrototypeOf(h)===Object.prototype)for(var w in h)a.set(w,h[w]);else if(typeof h.keys=="function"&&typeof h.get=="function")for(const v of h.keys())a.set(v,h.get(v));else throw Error("Unknown input type for opt_headers: "+String(h));h=Array.from(a.keys()).find(v=>v.toLowerCase()=="content-type"),w=l.FormData&&t instanceof l.FormData,!(Array.prototype.indexOf.call(pa,s,void 0)>=0)||h||w||a.set("Content-Type","application/x-www-form-urlencoded;charset=utf-8");for(const[v,T]of a)this.g.setRequestHeader(v,T);this.F&&(this.g.responseType=this.F),"withCredentials"in this.g&&this.g.withCredentials!==this.H&&(this.g.withCredentials=this.H);try{this.m&&(clearTimeout(this.m),this.m=null),this.v=!0,this.g.send(t),this.v=!1}catch(v){dr(this,v)}};function dr(t,s){t.h=!1,t.g&&(t.j=!0,t.g.abort(),t.j=!1),t.l=s,t.o=5,pr(t),Ht(t)}function pr(t){t.A||(t.A=!0,B(t,"complete"),B(t,"error"))}n.abort=function(t){this.g&&this.h&&(this.h=!1,this.j=!0,this.g.abort(),this.j=!1,this.o=t||7,B(this,"complete"),B(this,"abort"),Ht(this))},n.N=function(){this.g&&(this.h&&(this.h=!1,this.j=!0,this.g.abort(),this.j=!1),Ht(this,!0)),L.Z.N.call(this)},n.Ca=function(){this.u||(this.B||this.v||this.j?gr(this):this.Xa())},n.Xa=function(){gr(this)};function gr(t){if(t.h&&typeof c<"u"){if(t.v&&Ee(t)==4)setTimeout(t.Ca.bind(t),0);else if(B(t,"readystatechange"),Ee(t)==4){t.h=!1;try{const v=t.ca();e:switch(v){case 200:case 201:case 202:case 204:case 206:case 304:case 1223:var s=!0;break e;default:s=!1}var a;if(!(a=s)){var h;if(h=v===0){let T=String(t.D).match(rr)[1]||null;!T&&l.self&&l.self.location&&(T=l.self.location.protocol.slice(0,-1)),h=!da.test(T?T.toLowerCase():"")}a=h}if(a)B(t,"complete"),B(t,"success");else{t.o=6;try{var w=Ee(t)>2?t.g.statusText:""}catch{w=""}t.l=w+" ["+t.ca()+"]",pr(t)}}finally{Ht(t)}}}}function Ht(t,s){if(t.g){t.m&&(clearTimeout(t.m),t.m=null);const a=t.g;t.g=null,s||B(t,"ready");try{a.onreadystatechange=null}catch{}}}n.isActive=function(){return!!this.g};function Ee(t){return t.g?t.g.readyState:0}n.ca=function(){try{return Ee(this)>2?this.g.status:-1}catch{return-1}},n.la=function(){try{return this.g?this.g.responseText:""}catch{return""}},n.La=function(t){if(this.g){var s=this.g.responseText;return t&&s.indexOf(t)==0&&(s=s.substring(t.length)),qo(s)}};function mr(t){try{if(!t.g)return null;if("response"in t.g)return t.g.response;switch(t.F){case"":case"text":return t.g.responseText;case"arraybuffer":if("mozResponseArrayBuffer"in t.g)return t.g.mozResponseArrayBuffer}return null}catch{return null}}function ga(t){const s={};t=(t.g&&Ee(t)>=2&&t.g.getAllResponseHeaders()||"").split(`\r
`);for(let h=0;h<t.length;h++){if(f(t[h]))continue;var a=Zo(t[h]);const w=a[0];if(a=a[1],typeof a!="string")continue;a=a.trim();const v=s[w]||[];s[w]=v,v.push(a)}Ho(s,function(h){return h.join(", ")})}n.ya=function(){return this.o},n.Ha=function(){return typeof this.l=="string"?this.l:String(this.l)};function wt(t,s,a){return a&&a.internalChannelParams&&a.internalChannelParams[t]||s}function yr(t){this.za=0,this.i=[],this.j=new ct,this.ba=this.na=this.J=this.W=this.g=this.wa=this.G=this.H=this.u=this.U=this.o=null,this.Ya=this.V=0,this.Sa=wt("failFast",!1,t),this.F=this.C=this.v=this.m=this.l=null,this.X=!0,this.xa=this.K=-1,this.Y=this.A=this.D=0,this.Qa=wt("baseRetryDelayMs",5e3,t),this.Za=wt("retryDelaySeedMs",1e4,t),this.Ta=wt("forwardChannelMaxRetries",2,t),this.va=wt("forwardChannelRequestTimeoutMs",2e4,t),this.ma=t&&t.xmlHttpFactory||void 0,this.Ua=t&&t.Rb||void 0,this.Aa=t&&t.useFetchStreams||!1,this.O=void 0,this.L=t&&t.supportsCrossDomainXhr||!1,this.M="",this.h=new Zi(t&&t.concurrentRequestLimit),this.Ba=new fa,this.S=t&&t.fastHandshake||!1,this.R=t&&t.encodeInitMessageHeaders||!1,this.S&&this.R&&(this.R=!1),this.Ra=t&&t.Pb||!1,t&&t.ua&&this.j.ua(),t&&t.forceLongPolling&&(this.X=!1),this.aa=!this.S&&this.X&&t&&t.detectBufferingProxy||!1,this.ia=void 0,t&&t.longPollingTimeout&&t.longPollingTimeout>0&&(this.ia=t.longPollingTimeout),this.ta=void 0,this.T=0,this.P=!1,this.ja=this.B=null}n=yr.prototype,n.ka=8,n.I=1,n.connect=function(t,s,a,h){H(0),this.W=t,this.H=s||{},a&&h!==void 0&&(this.H.OSID=a,this.H.OAID=h),this.F=this.X,this.J=Ar(this,null,this.W),Vt(this)};function Hn(t){if(wr(t),t.I==3){var s=t.V++,a=ee(t.J);if(O(a,"SID",t.M),O(a,"RID",s),O(a,"TYPE","terminate"),It(t,a),s=new Ie(t,t.j,s),s.M=2,s.A=jt(ee(a)),a=!1,l.navigator&&l.navigator.sendBeacon)try{a=l.navigator.sendBeacon(s.A.toString(),"")}catch{}!a&&l.Image&&(new Image().src=s.A,a=!0),a||(s.g=Cr(s.j,null),s.g.ea(s.A)),s.F=Date.now(),Ft(s)}Sr(t)}function $t(t){t.g&&(Vn(t),t.g.cancel(),t.g=null)}function wr(t){$t(t),t.v&&(l.clearTimeout(t.v),t.v=null),Wt(t),t.h.cancel(),t.m&&(typeof t.m=="number"&&l.clearTimeout(t.m),t.m=null)}function Vt(t){if(!er(t.h)&&!t.m){t.m=!0;var s=t.Ea;we||u(),q||(we(),q=!0),g.add(s,t),t.D=0}}function ma(t,s){return tr(t.h)>=t.h.j-(t.m?1:0)?!1:t.m?(t.i=s.G.concat(t.i),!0):t.I==1||t.I==2||t.D>=(t.Sa?0:t.Ta)?!1:(t.m=at(E(t.Ea,t,s),br(t,t.D)),t.D++,!0)}n.Ea=function(t){if(this.m)if(this.m=null,this.I==1){if(!t){this.V=Math.floor(Math.random()*1e5),t=this.V++;const w=new Ie(this,this.j,t);let v=this.o;if(this.U&&(v?(v=ki(v),Di(v,this.U)):v=this.U),this.u!==null||this.R||(w.J=v,v=null),this.S)e:{for(var s=0,a=0;a<this.i.length;a++){t:{var h=this.i[a];if("__data__"in h.map&&(h=h.map.__data__,typeof h=="string")){h=h.length;break t}h=void 0}if(h===void 0)break;if(s+=h,s>4096){s=a;break e}if(s===4096||a===this.i.length-1){s=a+1;break e}}s=1e3}else s=1e3;s=_r(this,w,s),a=ee(this.J),O(a,"RID",t),O(a,"CVER",22),this.G&&O(a,"X-HTTP-Session-Id",this.G),It(this,a),v&&(this.R?s="headers="+lt(fr(v))+"&"+s:this.u&&Bn(a,this.u,v)),xn(this.h,w),this.Ra&&O(a,"TYPE","init"),this.S?(O(a,"$req",s),O(a,"SID","null"),w.U=!0,Nn(w,a,null)):Nn(w,a,s),this.I=2}}else this.I==3&&(t?Ir(this,t):this.i.length==0||er(this.h)||Ir(this))};function Ir(t,s){var a;s?a=s.l:a=t.V++;const h=ee(t.J);O(h,"SID",t.M),O(h,"RID",a),O(h,"AID",t.K),It(t,h),t.u&&t.o&&Bn(h,t.u,t.o),a=new Ie(t,t.j,a,t.D+1),t.u===null&&(a.J=t.o),s&&(t.i=s.G.concat(t.i)),s=_r(t,a,1e3),a.H=Math.round(t.va*.5)+Math.round(t.va*.5*Math.random()),xn(t.h,a),Nn(a,h,s)}function It(t,s){t.H&&Nt(t.H,function(a,h){O(s,h,a)}),t.l&&Nt({},function(a,h){O(s,h,a)})}function _r(t,s,a){a=Math.min(t.i.length,a);const h=t.l?E(t.l.Ka,t.l,t):null;e:{var w=t.i;let P=-1;for(;;){const x=["count="+a];P==-1?a>0?(P=w[0].g,x.push("ofs="+P)):P=0:x.push("ofs="+P);let R=!0;for(let F=0;F<a;F++){var v=w[F].g;const te=w[F].map;if(v-=P,v<0)P=Math.max(0,w[F].g-100),R=!1;else try{v="req"+v+"_"||"";try{var T=te instanceof Map?te:Object.entries(te);for(const[xe,Te]of T){let be=Te;y(Te)&&(be=Pn(Te)),x.push(v+xe+"="+encodeURIComponent(be))}}catch(xe){throw x.push(v+"type="+encodeURIComponent("_badmap")),xe}}catch{h&&h(te)}}if(R){T=x.join("&");break e}}T=void 0}return t=t.i.splice(0,a),s.G=t,T}function vr(t){if(!t.g&&!t.v){t.Y=1;var s=t.Da;we||u(),q||(we(),q=!0),g.add(s,t),t.A=0}}function $n(t){return t.g||t.v||t.A>=3?!1:(t.Y++,t.v=at(E(t.Da,t),br(t,t.A)),t.A++,!0)}n.Da=function(){if(this.v=null,Er(this),this.aa&&!(this.P||this.g==null||this.T<=0)){var t=4*this.T;this.j.info("BP detection timer enabled: "+t),this.B=at(E(this.Wa,this),t)}},n.Wa=function(){this.B&&(this.B=null,this.j.info("BP detection timeout reached."),this.j.info("Buffering proxy detected and switch to long-polling!"),this.F=!1,this.P=!0,H(10),$t(this),Er(this))};function Vn(t){t.B!=null&&(l.clearTimeout(t.B),t.B=null)}function Er(t){t.g=new Ie(t,t.j,"rpc",t.Y),t.u===null&&(t.g.J=t.o),t.g.P=0;var s=ee(t.na);O(s,"RID","rpc"),O(s,"SID",t.M),O(s,"AID",t.K),O(s,"CI",t.F?"0":"1"),!t.F&&t.ia&&O(s,"TO",t.ia),O(s,"TYPE","xmlhttp"),It(t,s),t.u&&t.o&&Bn(s,t.u,t.o),t.O&&(t.g.H=t.O);var a=t.g;t=t.ba,a.M=1,a.A=jt(ee(s)),a.u=null,a.R=!0,Yi(a,t)}n.Va=function(){this.C!=null&&(this.C=null,$t(this),$n(this),H(19))};function Wt(t){t.C!=null&&(l.clearTimeout(t.C),t.C=null)}function Tr(t,s){var a=null;if(t.g==s){Wt(t),Vn(t),t.g=null;var h=2}else if(Un(t.h,s))a=s.G,nr(t.h,s),h=1;else return;if(t.I!=0){if(s.o)if(h==1){a=s.u?s.u.length:0,s=Date.now()-s.F;var w=t.D;h=Ut(),B(h,new zi(h,a)),Vt(t)}else vr(t);else if(w=s.m,w==3||w==0&&s.X>0||!(h==1&&ma(t,s)||h==2&&$n(t)))switch(a&&a.length>0&&(s=t.h,s.i=s.i.concat(a)),w){case 1:Ue(t,5);break;case 4:Ue(t,10);break;case 3:Ue(t,6);break;default:Ue(t,2)}}}function br(t,s){let a=t.Qa+Math.floor(Math.random()*t.Za);return t.isActive()||(a*=2),a*s}function Ue(t,s){if(t.j.info("Error code "+s),s==2){var a=E(t.bb,t),h=t.Ua;const w=!h;h=new _e(h||"//www.google.com/images/cleardot.gif"),l.location&&l.location.protocol=="http"||ut(h,"https"),jt(h),w?ha(h.toString(),a):ua(h.toString(),a)}else H(2);t.I=0,t.l&&t.l.pa(s),Sr(t),wr(t)}n.bb=function(t){t?(this.j.info("Successfully pinged google.com"),H(2)):(this.j.info("Failed to ping google.com"),H(1))};function Sr(t){if(t.I=0,t.ja=[],t.l){const s=ir(t.h);(s.length!=0||t.i.length!=0)&&(D(t.ja,s),D(t.ja,t.i),t.h.i.length=0,N(t.i),t.i.length=0),t.l.oa()}}function Ar(t,s,a){var h=a instanceof _e?ee(a):new _e(a);if(h.g!="")s&&(h.g=s+"."+h.g),ft(h,h.u);else{var w=l.location;h=w.protocol,s=s?s+"."+w.hostname:w.hostname,w=+w.port;const v=new _e(null);h&&ut(v,h),s&&(v.g=s),w&&ft(v,w),a&&(v.h=a),h=v}return a=t.G,s=t.wa,a&&s&&O(h,a,s),O(h,"VER",t.ka),It(t,h),h}function Cr(t,s,a){if(s&&!t.L)throw Error("Can't create secondary domain capable XhrIo object.");return s=t.Aa&&!t.ma?new L(new jn({ab:a})):new L(t.ma),s.Fa(t.L),s}n.isActive=function(){return!!this.l&&this.l.isActive(this)};function Pr(){}n=Pr.prototype,n.ra=function(){},n.qa=function(){},n.pa=function(){},n.oa=function(){},n.isActive=function(){return!0},n.Ka=function(){};function zt(){}zt.prototype.g=function(t,s){return new z(t,s)};function z(t,s){j.call(this),this.g=new yr(s),this.l=t,this.h=s&&s.messageUrlParams||null,t=s&&s.messageHeaders||null,s&&s.clientProtocolHeaderRequired&&(t?t["X-Client-Protocol"]="webchannel":t={"X-Client-Protocol":"webchannel"}),this.g.o=t,t=s&&s.initMessageHeaders||null,s&&s.messageContentType&&(t?t["X-WebChannel-Content-Type"]=s.messageContentType:t={"X-WebChannel-Content-Type":s.messageContentType}),s&&s.sa&&(t?t["X-WebChannel-Client-Profile"]=s.sa:t={"X-WebChannel-Client-Profile":s.sa}),this.g.U=t,(t=s&&s.Qb)&&!f(t)&&(this.g.u=t),this.A=s&&s.supportsCrossDomainXhr||!1,this.v=s&&s.sendRawJson||!1,(s=s&&s.httpSessionIdParam)&&!f(s)&&(this.g.G=s,t=this.h,t!==null&&s in t&&(t=this.h,s in t&&delete t[s])),this.j=new Xe(this)}b(z,j),z.prototype.m=function(){this.g.l=this.j,this.A&&(this.g.L=!0),this.g.connect(this.l,this.h||void 0)},z.prototype.close=function(){Hn(this.g)},z.prototype.o=function(t){var s=this.g;if(typeof t=="string"){var a={};a.__data__=t,t=a}else this.v&&(a={},a.__data__=Pn(t),t=a);s.i.push(new na(s.Ya++,t)),s.I==3&&Vt(s)},z.prototype.N=function(){this.g.l=null,delete this.j,Hn(this.g),delete this.g,z.Z.N.call(this)};function Rr(t){Rn.call(this),t.__headers__&&(this.headers=t.__headers__,this.statusCode=t.__status__,delete t.__headers__,delete t.__status__);var s=t.__sm__;if(s){e:{for(const a in s){t=a;break e}t=void 0}(this.i=t)&&(t=this.i,s=s!==null&&t in s?s[t]:void 0),this.data=s}else this.data=t}b(Rr,Rn);function kr(){kn.call(this),this.status=1}b(kr,kn);function Xe(t){this.g=t}b(Xe,Pr),Xe.prototype.ra=function(){B(this.g,"a")},Xe.prototype.qa=function(t){B(this.g,new Rr(t))},Xe.prototype.pa=function(t){B(this.g,new kr)},Xe.prototype.oa=function(){B(this.g,"b")},zt.prototype.createWebChannel=zt.prototype.g,z.prototype.send=z.prototype.o,z.prototype.open=z.prototype.m,z.prototype.close=z.prototype.close,wu=function(){return new zt},yu=function(){return Ut()},mu=Ne,gu={jb:0,mb:1,nb:2,Hb:3,Mb:4,Jb:5,Kb:6,Ib:7,Gb:8,Lb:9,PROXY:10,NOPROXY:11,Eb:12,Ab:13,Bb:14,zb:15,Cb:16,Db:17,fb:18,eb:19,gb:20},xt.NO_ERROR=0,xt.TIMEOUT=8,xt.HTTP_ERROR=6,pu=xt,Gi.COMPLETE="complete",du=Gi,Hi.EventType=st,st.OPEN="a",st.CLOSE="b",st.ERROR="c",st.MESSAGE="d",j.prototype.listen=j.prototype.J,fu=Hi,L.prototype.listenOnce=L.prototype.K,L.prototype.getLastError=L.prototype.Ha,L.prototype.getLastErrorCode=L.prototype.ya,L.prototype.getStatus=L.prototype.ca,L.prototype.getResponseJson=L.prototype.La,L.prototype.getResponseText=L.prototype.la,L.prototype.send=L.prototype.ea,L.prototype.setWithCredentials=L.prototype.Fa,uu=L}).apply(typeof Jt<"u"?Jt:typeof self<"u"?self:typeof window<"u"?window:{});var Iu="firebase",_u="13.4.0";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */ne(Iu,_u,"app");const yo="@firebase/installations",Si="0.6.24";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const wo=1e4,Io=`w:${Si}`,_o="FIS_v2",vu="https://firebaseinstallations.googleapis.com/v1",Eu=60*60*1e3,Tu="installations",bu="Installations";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Su={"missing-app-config-values":'Missing App configuration value: "{$valueName}"',"not-registered":"Firebase Installation is not registered.","installation-not-found":"Firebase Installation not found.","request-failed":'{$requestName} request failed with error "{$serverCode} {$serverStatus}: {$serverMessage}"',"app-offline":"Could not process request. Application offline.","delete-pending-registration":"Can't delete installation while there is a pending registration request."},ze=new qe(Tu,bu,Su);function vo(n){return n instanceof oe&&n.code.includes("request-failed")}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Eo({projectId:n}){return`${vu}/projects/${n}/installations`}function To(n){return{token:n.token,requestStatus:2,expiresIn:Cu(n.expiresIn),creationTime:Date.now()}}async function bo(n,e){const r=(await e.json()).error;return ze.create("request-failed",{requestName:n,serverCode:r.code,serverMessage:r.message,serverStatus:r.status})}function So({apiKey:n}){return new Headers({"Content-Type":"application/json",Accept:"application/json","x-goog-api-key":n})}function Au(n,{refreshToken:e}){const i=So(n);return i.append("Authorization",Pu(e)),i}async function Ao(n){const e=await n();return e.status>=500&&e.status<600?n():e}function Cu(n){return Number(n.replace("s","000"))}function Pu(n){return`${_o} ${n}`}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Ru({appConfig:n,heartbeatServiceProvider:e},{fid:i}){const r=Eo(n),o=So(n),c=e.getImmediate({optional:!0});if(c){const E=await c.getHeartbeatsHeader();E&&o.append("x-firebase-client",E)}const l={fid:i,authVersion:_o,appId:n.appId,sdkVersion:Io},y={method:"POST",headers:o,body:JSON.stringify(l)},_=await Ao(()=>fetch(r,y));if(_.ok){const E=await _.json();return{fid:E.fid||i,registrationStatus:2,refreshToken:E.refreshToken,authToken:To(E.authToken)}}else throw await bo("Create Installation",_)}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Co(n){return new Promise(e=>{setTimeout(e,n)})}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ku(n){return btoa(String.fromCharCode(...n)).replace(/\+/g,"-").replace(/\//g,"_")}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ou=/^[cdef][\w-]{21}$/,li="";function Du(){try{const n=new Uint8Array(17);(self.crypto||self.msCrypto).getRandomValues(n),n[0]=112+n[0]%16;const i=Nu(n);return Ou.test(i)?i:li}catch{return li}}function Nu(n){return ku(n).substr(0,22)}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function In(n){return`${n.appName}!${n.appId}`}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Po=new Map;function Ro(n,e){const i=In(n);ko(i,e),Lu(i,e)}function ko(n,e){const i=Po.get(n);if(i)for(const r of i)r(e)}function Lu(n,e){const i=Mu();i&&i.postMessage({key:n,fid:e}),Uu()}let Be=null;function Mu(){return!Be&&"BroadcastChannel"in self&&(Be=new BroadcastChannel("[Firebase] FID Change"),Be.onmessage=n=>{ko(n.data.key,n.data.fid)}),Be}function Uu(){Po.size===0&&Be&&(Be.close(),Be=null)}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const xu="firebase-installations-database",Fu=1,Ge="firebase-installations-store";let Qn=null;function Ai(){return Qn||(Qn=Ps(xu,Fu,{upgrade:(n,e)=>{switch(e){case 0:n.createObjectStore(Ge)}}})),Qn}async function un(n,e){const i=In(n),o=(await Ai()).transaction(Ge,"readwrite"),c=o.objectStore(Ge),l=await c.get(i);return await c.put(e,i),await o.done,(!l||l.fid!==e.fid)&&Ro(n,e.fid),e}async function Oo(n){const e=In(n),r=(await Ai()).transaction(Ge,"readwrite");await r.objectStore(Ge).delete(e),await r.done}async function _n(n,e){const i=In(n),o=(await Ai()).transaction(Ge,"readwrite"),c=o.objectStore(Ge),l=await c.get(i),y=e(l);return y===void 0?await c.delete(i):await c.put(y,i),await o.done,y&&(!l||l.fid!==y.fid)&&Ro(n,y.fid),y}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Ci(n){let e;const i=await _n(n.appConfig,r=>{const o=ju(r),c=Bu(n,o);return e=c.registrationPromise,c.installationEntry});return i.fid===li?{installationEntry:await e}:{installationEntry:i,registrationPromise:e}}function ju(n){const e=n||{fid:Du(),registrationStatus:0};return Do(e)}function Bu(n,e){if(e.registrationStatus===0){if(!navigator.onLine){const o=Promise.reject(ze.create("app-offline"));return{installationEntry:e,registrationPromise:o}}const i={fid:e.fid,registrationStatus:1,registrationTime:Date.now()},r=Hu(n,i);return{installationEntry:i,registrationPromise:r}}else return e.registrationStatus===1?{installationEntry:e,registrationPromise:$u(n)}:{installationEntry:e}}async function Hu(n,e){try{const i=await Ru(n,e);return un(n.appConfig,i)}catch(i){throw vo(i)&&i.customData.serverCode===409?await Oo(n.appConfig):await un(n.appConfig,{fid:e.fid,registrationStatus:0}),i}}async function $u(n){let e=await hs(n.appConfig);for(;e.registrationStatus===1;)await Co(100),e=await hs(n.appConfig);if(e.registrationStatus===0){const{installationEntry:i,registrationPromise:r}=await Ci(n);return r||i}return e}function hs(n){return _n(n,e=>{if(!e)throw ze.create("installation-not-found");return Do(e)})}function Do(n){return Vu(n)?{fid:n.fid,registrationStatus:0}:n}function Vu(n){return n.registrationStatus===1&&n.registrationTime+wo<Date.now()}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Wu({appConfig:n,heartbeatServiceProvider:e},i){const r=zu(n,i),o=Au(n,i),c=e.getImmediate({optional:!0});if(c){const E=await c.getHeartbeatsHeader();E&&o.append("x-firebase-client",E)}const l={installation:{sdkVersion:Io,appId:n.appId}},y={method:"POST",headers:o,body:JSON.stringify(l)},_=await Ao(()=>fetch(r,y));if(_.ok){const E=await _.json();return To(E)}else throw await bo("Generate Auth Token",_)}function zu(n,{fid:e}){return`${Eo(n)}/${e}/authTokens:generate`}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Pi(n,e=!1){let i;const r=await _n(n.appConfig,c=>{if(!No(c))throw ze.create("not-registered");const l=c.authToken;if(!e&&Ku(l))return c;if(l.requestStatus===1)return i=Gu(n,e),c;{if(!navigator.onLine)throw ze.create("app-offline");const y=Yu(c);return i=qu(n,y),y}});return i?await i:r.authToken}async function Gu(n,e){let i=await us(n.appConfig);for(;i.authToken.requestStatus===1;)await Co(100),i=await us(n.appConfig);const r=i.authToken;return r.requestStatus===0?Pi(n,e):r}function us(n){return _n(n,e=>{if(!No(e))throw ze.create("not-registered");const i=e.authToken;return Xu(i)?{...e,authToken:{requestStatus:0}}:e})}async function qu(n,e){try{const i=await Wu(n,e),r={...e,authToken:i};return await un(n.appConfig,r),i}catch(i){if(vo(i)&&(i.customData.serverCode===401||i.customData.serverCode===404))await Oo(n.appConfig);else{const r={...e,authToken:{requestStatus:0}};await un(n.appConfig,r)}throw i}}function No(n){return n!==void 0&&n.registrationStatus===2}function Ku(n){return n.requestStatus===2&&!Ju(n)}function Ju(n){const e=Date.now();return e<n.creationTime||n.creationTime+n.expiresIn<e+Eu}function Yu(n){const e={requestStatus:1,requestTime:Date.now()};return{...n,authToken:e}}function Xu(n){return n.requestStatus===1&&n.requestTime+wo<Date.now()}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Qu(n){const e=n,{installationEntry:i,registrationPromise:r}=await Ci(e);return r?r.catch(console.error):Pi(e).catch(console.error),i.fid}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Zu(n,e=!1){const i=n;return await ef(i),(await Pi(i,e)).token}async function ef(n){const{registrationPromise:e}=await Ci(n);e&&await e}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function tf(n){if(!n||!n.options)throw Zn("App Configuration");if(!n.name)throw Zn("App Name");const e=["projectId","apiKey","appId"];for(const i of e)if(!n.options[i])throw Zn(i);return{appName:n.name,projectId:n.options.projectId,apiKey:n.options.apiKey,appId:n.options.appId}}function Zn(n){return ze.create("missing-app-config-values",{valueName:n})}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Lo="installations",nf="installations-internal",rf=n=>{const e=n.getProvider("app").getImmediate(),i=tf(e),r=nt(e,"heartbeat");return{app:e,appConfig:i,heartbeatServiceProvider:r,_delete:()=>Promise.resolve()}},sf=n=>{const e=n.getProvider("app").getImmediate(),i=nt(e,Lo).getImmediate();return{getId:()=>Qu(i),getToken:o=>Zu(i,o)}};function of(){fe(new re(Lo,rf,"PUBLIC")),fe(new re(nf,sf,"PRIVATE"))}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */of();ne(yo,Si);ne(yo,Si,"esm2020");/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const fn="analytics",af="firebase_id",cf="origin",lf=60*1e3,hf="https://firebase.googleapis.com/v1alpha/projects/-/apps/{app-id}/webConfig",Mo="https://www.googletagmanager.com/gtag/js";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const W=new pi("@firebase/analytics");/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Uo(n){return Promise.all(n.map(e=>e.catch(i=>i)))}function uf(n,e){const i=document.createElement("script");Ls(i,`${Mo}?l=${n}&id=${e}`),i.async=!0,document.head.appendChild(i)}function ff(n){let e=[];return Array.isArray(window[n])?e=window[n]:window[n]=e,e}async function df(n,e,i,r,o,c){const l=r[o];try{if(l)await e[l];else{const _=(await Uo(i)).find(E=>E.measurementId===o);_&&await e[_.appId]}}catch(y){W.error(y)}n("config",o,c)}async function pf(n,e,i,r,o){try{let c=[];if(o&&o.send_to){let l=o.send_to;Array.isArray(l)||(l=[l]);const y=await Uo(i);for(const _ of l){const E=y.find(b=>b.measurementId===_),S=E&&e[E.appId];if(S)c.push(S);else{c=[];break}}}c.length===0&&(c=Object.values(e)),await Promise.all(c),n("event",r,o||{})}catch(c){W.error(c)}}function gf(n,e,i,r){async function o(c,...l){try{if(c==="event"){const[y,_]=l;await pf(n,e,i,y,_)}else if(c==="config"){const[y,_]=l;await df(n,e,i,r,y,_)}else if(c==="consent"){const[y,_]=l;n("consent",y,_)}else if(c==="get"){const[y,_,E]=l;n("get",y,_,E)}else if(c==="set"){const[y]=l;n("set",y)}else n(c,...l)}catch(y){W.error(y)}}return o}function mf(n,e,i,r,o){let c=function(...l){window[r].push(arguments)};return window[o]&&typeof window[o]=="function"&&(c=window[o]),window[o]=gf(c,n,e,i),{gtagCore:c,wrappedGtag:window[o]}}function yf(n){const e=window.document.getElementsByTagName("script");for(const i of Object.values(e))if(i.src&&i.src.includes(Mo)&&i.src.includes(n))return i;return null}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const wf={"already-exists":"A Firebase Analytics instance with the appId {$id}  already exists. Only one Firebase Analytics instance can be created for each appId.","already-initialized":"initializeAnalytics() cannot be called again with different options than those it was initially called with. It can be called again with the same options to return the existing instance, or getAnalytics() can be used to get a reference to the already-initialized instance.","already-initialized-settings":"Firebase Analytics has already been initialized.settings() must be called before initializing any Analytics instanceor it will have no effect.","interop-component-reg-failed":"Firebase Analytics Interop Component failed to instantiate: {$reason}","invalid-analytics-context":"Firebase Analytics is not supported in this environment. Wrap initialization of analytics in analytics.isSupported() to prevent initialization in unsupported environments. Details: {$errorInfo}","indexeddb-unavailable":"IndexedDB unavailable or restricted in this environment. Wrap initialization of analytics in analytics.isSupported() to prevent initialization in unsupported environments. Details: {$errorInfo}","fetch-throttle":"The config fetch request timed out while in an exponential backoff state. Unix timestamp in milliseconds when fetch request throttling ends: {$throttleEndTimeMillis}.","config-fetch-failed":"Dynamic config fetch failed: [{$httpStatus}] {$responseMessage}","no-api-key":'The "apiKey" field is empty in the local Firebase config. Firebase Analytics requires this field tocontain a valid API key.',"no-app-id":'The "appId" field is empty in the local Firebase config. Firebase Analytics requires this field tocontain a valid app ID.',"no-client-id":'The "client_id" field is empty.'},J=new qe("analytics","Analytics",wf);/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const If=30,_f=1e3;class vf{constructor(e={},i=_f){this.throttleMetadata=e,this.intervalMillis=i}getThrottleMetadata(e){return this.throttleMetadata[e]}setThrottleMetadata(e,i){this.throttleMetadata[e]=i}deleteThrottleMetadata(e){delete this.throttleMetadata[e]}}const xo=new vf;function Ef(n){return new Headers({Accept:"application/json","x-goog-api-key":n})}async function Tf(n){const{appId:e,apiKey:i}=n,r={method:"GET",headers:Ef(i)},o=hf.replace("{app-id}",e),c=await fetch(o,r);if(c.status!==200&&c.status!==304){let l="";try{const y=await c.json();y.error?.message&&(l=y.error.message)}catch{}throw J.create("config-fetch-failed",{httpStatus:c.status,responseMessage:l})}return c.json()}async function bf(n,e=xo,i){const{appId:r,apiKey:o,measurementId:c}=n.options;if(!r)throw J.create("no-app-id");if(!o){if(c)return{measurementId:c,appId:r};throw J.create("no-api-key")}const l=e.getThrottleMetadata(r)||{backoffCount:0,throttleEndTimeMillis:Date.now()},y=new Cf;return setTimeout(async()=>{y.abort()},lf),Fo({appId:r,apiKey:o,measurementId:c},l,y,e)}async function Fo(n,{throttleEndTimeMillis:e,backoffCount:i},r,o=xo){const{appId:c,measurementId:l}=n;try{await Sf(r,e)}catch(y){if(l)return W.warn(`Timed out fetching this Firebase app's measurement ID from the server. Falling back to the measurement ID ${l} provided in the "measurementId" field in the local Firebase config. [${y?.message}]`),{appId:c,measurementId:l};throw y}try{const y=await Tf(n);return o.deleteThrottleMetadata(c),y}catch(y){const _=y;if(!Af(_)){if(o.deleteThrottleMetadata(c),l)return W.warn(`Failed to fetch this Firebase app's measurement ID from the server. Falling back to the measurement ID ${l} provided in the "measurementId" field in the local Firebase config. [${_?.message}]`),{appId:c,measurementId:l};throw y}const E=Number(_?.customData?.httpStatus)===503?Nr(i,o.intervalMillis,If):Nr(i,o.intervalMillis),S={throttleEndTimeMillis:Date.now()+E,backoffCount:i+1};return o.setThrottleMetadata(c,S),W.debug(`Calling attemptFetch again in ${E} millis`),Fo(n,S,r,o)}}function Sf(n,e){return new Promise((i,r)=>{const o=Math.max(e-Date.now(),0),c=setTimeout(i,o);n.addEventListener(()=>{clearTimeout(c),r(J.create("fetch-throttle",{throttleEndTimeMillis:e}))})})}function Af(n){if(!(n instanceof oe)||!n.customData)return!1;const e=Number(n.customData.httpStatus);return e===429||e===500||e===503||e===504}class Cf{constructor(){this.listeners=[]}addEventListener(e){this.listeners.push(e)}abort(){this.listeners.forEach(e=>e())}}async function Pf(n,e,i,r,o){if(o&&o.global){n("event",i,r);return}else{const c=await e,l={...r,send_to:c};n("event",i,l)}}async function Rf(n,e,i,r){if(r&&r.global){const o={};for(const c of Object.keys(i))o[`user_properties.${c}`]=i[c];return n("set",o),Promise.resolve()}else{const o=await e;n("config",o,{update:!0,user_properties:i})}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function kf(){if(ui())try{await fi()}catch(n){return W.warn(J.create("indexeddb-unavailable",{errorInfo:n?.toString()}).message),!1}else return W.warn(J.create("indexeddb-unavailable",{errorInfo:"IndexedDB is not available in this environment."}).message),!1;return!0}async function Of(n,e,i,r,o,c,l){const y=bf(n);y.then(C=>{i[C.measurementId]=C.appId,n.options.measurementId&&C.measurementId!==n.options.measurementId&&W.warn(`The measurement ID in the local Firebase config (${n.options.measurementId}) does not match the measurement ID fetched from the server (${C.measurementId}). To ensure analytics events are always sent to the correct Analytics property, update the measurement ID field in the local config or remove it from the local config.`)}).catch(C=>W.error(C)),e.push(y);const _=kf().then(C=>{if(C)return r.getId()}),[E,S]=await Promise.all([y,_]);yf(c)||uf(c,E.measurementId),o("js",new Date);const b=l?.config??{};return b[cf]="firebase",b.update=!0,S!=null&&(b[af]=S),o("config",E.measurementId,b),E.measurementId}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Df{constructor(e){this.app=e}_delete(){return delete et[this.app.options.appId],Promise.resolve()}}let et={},fs=[];const ds={};let ei="dataLayer",Nf="gtag",ps,Ri,gs=!1;function Lf(){const n=[];if(hi()&&n.push("This is a browser extension environment."),Ss()||n.push("Cookies are not available."),n.length>0){const e=n.map((r,o)=>`(${o+1}) ${r}`).join(" "),i=J.create("invalid-analytics-context",{errorInfo:e});W.warn(i.message)}}function Mf(n,e,i){Lf();const r=n.options.appId;if(!r)throw J.create("no-app-id");if(!n.options.apiKey)if(n.options.measurementId)W.warn(`The "apiKey" field is empty in the local Firebase config. This is needed to fetch the latest measurement ID for this Firebase app. Falling back to the measurement ID ${n.options.measurementId} provided in the "measurementId" field in the local Firebase config.`);else throw J.create("no-api-key");if(et[r]!=null)throw J.create("already-exists",{id:r});if(!gs){ff(ei);const{wrappedGtag:c,gtagCore:l}=mf(et,fs,ds,ei,Nf);Ri=c,ps=l,gs=!0}return et[r]=Of(n,fs,ds,e,ps,ei,i),new Df(n)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Xf(n=Rs()){n=G(n);const e=nt(n,fn);return e.isInitialized()?e.getImmediate():Uf(n)}function Uf(n,e={}){const i=nt(n,fn);if(i.isInitialized()){const o=i.getImmediate();if($e(e,i.getOptions()))return o;throw J.create("already-initialized")}return i.initialize({options:e})}async function Qf(){if(hi()||!Ss()||!ui())return!1;try{return await fi()}catch{return!1}}function xf(n,e,i){n=G(n),Rf(Ri,et[n.app.options.appId],e,i).catch(r=>W.error(r))}function Ff(n,e,i,r){n=G(n),Pf(Ri,et[n.app.options.appId],e,i,r).catch(o=>W.error(o))}const ms="@firebase/analytics",ys="0.10.26";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function jf(){fe(new re(fn,(e,{options:i})=>{const r=e.getProvider("app").getImmediate(),o=e.getProvider("installations-internal").getImmediate();return Mf(r,o,i)},"PUBLIC")),fe(new re("analytics-internal",n,"PRIVATE")),ne(ms,ys),ne(ms,ys,"esm2020");function n(e){try{const i=e.getProvider(fn).getImmediate();return{logEvent:(r,o,c)=>Ff(i,r,o,c),setUserProperties:(r,o)=>xf(i,r,o)}}catch(i){throw J.create("interop-component-reg-failed",{reason:i})}}}jf();export{Jf as A,Vf as B,re as C,Kf as D,mu as E,oe as F,Pe as G,lu as I,pi as L,hu as M,gu as S,fu as W,uu as X,K as _,k as a,nt as b,Bf as c,$e as d,Hf as e,G as f,Rs as g,$f as h,di as i,$ as j,yu as k,du as l,pu as m,wu as n,fe as o,Ba as p,Ct as q,ne as r,jc as s,Yf as t,Qf as u,Xf as v,qf as w,Wf as x,Gf as y,zf as z};
