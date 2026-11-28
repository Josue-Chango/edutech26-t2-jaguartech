try{(function(){var e=typeof window<`u`?window:typeof global<`u`?global:typeof globalThis<`u`?globalThis:typeof self<`u`?self:{},t=new e.Error().stack;t&&(e._sentryDebugIds=e._sentryDebugIds||{},e._sentryDebugIds[t]=`d584ae90-7c14-47ad-830d-af46a68ae335`,e._sentryDebugIdIdentifier=`sentry-dbid-d584ae90-7c14-47ad-830d-af46a68ae335`)})()}catch{}import{Bd as e,Id as t,Jf as n,Kd as r,Ld as i,Rd as a,Tf as o,Ud as s,Wd as c,Zd as l,bp as u,hp as d,jf as f,np as p,uf as m,vd as h,zd as g,zf as _}from"./vendor-BAz1SBLw.js";import{Gn as v,Jd as y,LS as b,NA as x,NM as S,Oj as C,Wj as w,Wn as T,bM as E,bb as D,fb as O,kM as k,mj as A,zM as j,zy as M}from"./app-CO1LT8xx.js";import{t as N}from"./Modal-CWo3rfgl.js";l(),f(),p();var P={key:0},F={class:`mb-s`},I={class:`mb-s`},L={class:`action-buttons`},R=`import`,z=S(r({__name:`ChatEmbedModal`,props:{modalBus:{default:()=>w()}},setup(r){let l=r,f=j(),p=b(),S=y(),w=_([{label:`CDN Embed`,value:`cdn`},{label:`Vue Embed`,value:`vue`},{label:`React Embed`,value:`react`},{label:`Other`,value:`other`}]),z=_(`cdn`),B=t(()=>{for(let e of[M,O]){let t=S.value.allNodes.find(t=>t.type===e);if(t){if(e===`@n8n/n8n-nodes-langchain.chatTrigger`&&!t.parameters.public)continue;return{type:e,node:t}}}return null}),V=t(()=>{let e=`${p.webhookUrl}${B.value?`/${B.value.node.webhookId}`:``}`;return B.value?.type===`@n8n/n8n-nodes-langchain.chatTrigger`?`${e}/chat`:e});function H(e,t=`	`){return e.split(`
`).map(e=>`${t}${e}`).join(`
`)}let U=t(()=>({import:`${R} '@n8n/chat/style.css';
${R} { createChat } from '@n8n/chat';`,createChat:`createChat({
	webhookUrl: '${V.value}'
});`,install:`npm install @n8n/chat`})),W=t(()=>`<link href="https://cdn.jsdelivr.net/npm/@n8n/chat/dist/style.css" rel="stylesheet" />
<script type="module">
${R} { createChat } from 'https://cdn.jsdelivr.net/npm/@n8n/chat/dist/chat.bundle.es.js';

${U.value.createChat}
<\/script>`),G=t(()=>`<script lang="ts" setup>
${R} { onMounted } from 'vue';
${U.value.import}

onMounted(() => {
${H(U.value.createChat)}
});
<\/script>`),K=t(()=>`${R} { useEffect } from 'react';
${U.value.import}

export const App = () => {
	useEffect(() => {
${H(U.value.createChat,`		`)}
	}, []);

	return (<div></div>);
};

<\/script>`),q=t(()=>`${U.value.import}

${U.value.createChat}`);function J(){l.modalBus.emit(`close`)}return(t,l)=>(m(),a(N,{"max-width":`960px`,title:n(f).baseText(`chatEmbed.title`),"event-bus":r.modalBus,name:n(D),center:!0},{content:o(()=>[i(`div`,{class:d(t.$style.container)},[c(n(x),{modelValue:z.value,"onUpdate:modelValue":l[0]||=e=>z.value=e,options:w.value},null,8,[`modelValue`,`options`]),z.value===`cdn`?g(``,!0):(m(),e(`div`,P,[i(`div`,F,[c(n(E),null,{default:o(()=>[s(u(n(f).baseText(`chatEmbed.install`)),1)]),_:1})]),c(v,{"model-value":U.value.install,"is-read-only":``},null,8,[`model-value`])])),i(`div`,I,[c(n(E),null,{default:o(()=>[c(n(h),{keypath:`chatEmbed.paste.${z.value}`,scope:`global`},{code:o(()=>[i(`code`,null,u(n(f).baseText(`chatEmbed.paste.${z.value}.file`)),1)]),_:1},8,[`keypath`])]),_:1})]),z.value===`cdn`?(m(),a(v,{key:1,"model-value":W.value,"is-read-only":``},null,8,[`model-value`])):g(``,!0),z.value===`vue`?(m(),a(v,{key:2,"model-value":G.value,"is-read-only":``},null,8,[`model-value`])):g(``,!0),z.value===`react`?(m(),a(T,{key:3,"model-value":K.value,"is-read-only":``},null,8,[`model-value`])):g(``,!0),z.value===`other`?(m(),a(T,{key:4,"model-value":q.value,"is-read-only":``},null,8,[`model-value`])):g(``,!0),c(n(E),null,{default:o(()=>[s(u(n(f).baseText(`chatEmbed.packageInfo.description`))+` `,1),c(n(C),{href:n(f).baseText(`chatEmbed.url`),"new-window":``,bold:``},{default:o(()=>[s(u(n(f).baseText(`chatEmbed.packageInfo.link`)),1)]),_:1},8,[`href`])]),_:1}),c(n(A),{class:`mt-s`},{default:o(()=>[s(u(n(f).baseText(`chatEmbed.chatTriggerNode`)),1)]),_:1})],2)]),footer:o(()=>[i(`div`,L,[c(n(k),{float:`right`,label:n(f).baseText(`chatEmbed.close`),onClick:J},null,8,[`label`])])]),_:1},8,[`title`,`event-bus`,`name`]))}}),[[`__cssModules`,{$style:{container:`_container_9huyq_1`}}]]);export{z as default};