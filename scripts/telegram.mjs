const mode=process.argv[2]??'health';
const {TELEGRAM_BOT_TOKEN:token,TELEGRAM_WEBHOOK_SECRET:secret,APP_URL:base}=process.env;
if(!token||!secret||!base||new URL(base).protocol!=='https:')throw new Error('Configure the bot token, webhook secret and public HTTPS APP_URL');
async function call(method,data={}){
  const res=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(10000)}).catch(()=>null);
  if(!res?.ok)throw new Error('Telegram request failed: '+method+' ('+(res?.status??'network')+')');
  const response=await res.json();
  if(!response.ok)throw new Error('Telegram rejected '+method);
  return response.result;
}
if(mode==='setup'){
  for(const [language_code,desc] of [['',['Головне меню','Як користуватися ботом','Почати']],['uk',['Головне меню','Як користуватися ботом','Почати']],['ru',['Главное меню','Как пользоваться ботом','Начать']],['it',['Menu principale','Come utilizzare il bot','Avvia']]]){
    await call('setMyCommands',{language_code,commands:['menu','help','start'].map((command,i)=>({command,description:desc[i]}))});
  }
  await call('setChatMenuButton',{menu_button:{type:'web_app',text:'ANDRII TRANS',web_app:{url:new URL('/miniapp',base).href}}});
  await call('setWebhook',{url:new URL('/api/telegram',base).href,secret_token:secret,allowed_updates:['message','callback_query']});
}else if(mode!=='health'){throw new Error('Use setup or health');}
const bot=await call('getMe');
const health=await call('getWebhookInfo');
console.log(JSON.stringify({username:bot.username,webhookHealthy:health.url===new URL('/api/telegram',base).href&&!health.last_error_date,pending:health.pending_update_count,lastErrorAt:health.last_error_date??null},null,2));
