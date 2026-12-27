export const STARTER_FATIGUE='うーん…癒しの灯りを…';
export const STARTER_REVIVED='やや！良い気分だ！ようこそ、ここは巨大ガニの背中の上の「背の国」です！';
export const HEALING_HINT='こんな具合なんですよ。癒しの灯りってなんですかね？';
export function starterHint(key,revived){return key==='residentMotion'&&!revived?HEALING_HINT:null;}
