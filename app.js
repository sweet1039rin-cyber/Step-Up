const data=window.StepUpData.children;
const testEvents=window.StepUpData.testEvents;
// 表示整理（2026-12-16）: 期末テスト（11/16〜18）は終了したため、
// ホームのカウントダウンを次の目標に差し替える。data 側の定義をここで上書きする。
// 長男：あいち情報専門学校 入試 2027-01-13（国語・数学＋面接）
// 次男：課題テスト 2027-01-07・08（範囲はウインタースクール）
if(testEvents&&typeof testEvents==='object'){
 testEvents.iori=[
  {subject:'3年',title:'学年末テスト（1/7）',date:'2027-01-07'},
  {subject:'国語・数学＋面接',title:'入試（1/13）',date:'2027-01-13'}
 ];
 testEvents.sakuya=[
  {subject:'ウインタースクール範囲',title:'課題テスト（1/7・8）',date:'2027-01-07'},
  {subject:'1・2年',title:'実力テスト（1/29）',date:'2027-01-29'}
 ];
 Object.keys(testEvents).forEach(id=>{if(id!=='iori'&&id!=='sakuya')delete testEvents[id]});
}
 let checkSyncStop=null,checkSyncKey="",checkSyncRetry=null;
// Sprint 47: 固定日付を廃止し、端末の現在日付を基準にする。
// 日付キーはローカル時刻のYYYY-MM-DD形式で統一する。
function computeTodayDateOnly(){const d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate())}
function formatDateKey(d){const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${day}`}
const TODAY=computeTodayDateOnly();
const PLAN_DATE=formatDateKey(TODAY);
// ==== 日付またぎ対策(ここから) ====
// PLAN_DATE はこのスクリプトの読み込み時点で固定される。タブを開いたまま
// 日付が変わると、開きっぱなしのタブは昨日のキー(stepup-v4-{昨日}-{子ども})に
// 書き続け、新しく開いた端末は今日のキーを読んでデフォルト計画を表示して
// しまう食い違いが起きる。そこで、タブが再表示された時と定期チェックで
// 日付のずれを検知し、ページを再読み込みして PLAN_DATE を正す。
// ただし編集中(入力フォーカス中・編集フォーム表示中)に再読み込みすると
// 未保存の入力が消えるため、その回は見送り、少し置いて再確認する。
(function watchPlanDate(){
 const loadedPlanDate=PLAN_DATE;
 let retryTimer=null;
 function currentPlanDate(){return formatDateKey(computeTodayDateOnly())}
 function isEditingNow(){
  const ae=document.activeElement;
  if(ae&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))return true;
  // 編集フォームが開いている間は編集中とみなす
  const forms=document.querySelectorAll('.material-form,.dokosuta-form');
  for(let i=0;i<forms.length;i++){if(!forms[i].classList.contains('hidden'))return true}
  // 表示中のテキスト入力・テキストエリアに未保存の文字が残っていれば編集中とみなす
  const fields=document.querySelectorAll('textarea,input');
  for(let i=0;i<fields.length;i++){
   const el=fields[i];
   if(el.offsetParent===null)continue; // 非表示(別画面・閉じたフォーム内)は対象外
   if(el.tagName==='TEXTAREA'){if(el.value&&el.value.trim())return true}
   else if(el.tagName==='INPUT'){
    const t=(el.getAttribute('type')||'text').toLowerCase();
    if((t==='text'||t==='search')&&el.value&&el.value.trim())return true;
   }
  }
  return false;
 }
 function checkPlanDate(){
  if(currentPlanDate()===loadedPlanDate)return;
  if(isEditingNow()){
   if(!retryTimer)retryTimer=setTimeout(()=>{retryTimer=null;checkPlanDate()},30000);
   return;
  }
  location.reload();
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkPlanDate()});
 setInterval(checkPlanDate,180000);
})();
// ==== 日付またぎ対策(ここまで) ====
const assignmentData=window.StepUpData.assignments;
const assignmentProgressKey=id=>`stepup-assignment-progress-${id}`;
const nextPlanKey=id=>`stepup-next-plan-${id}`;
const assignmentStatusLabels={completed:'完了済み','in-progress':'進行中','not-started':'未着手'};


// ============================================================
// update85: 朔埜の夏休み初期データの片付け
// 夏休みの初期データ（サマースクール／国語ワーク／理科ワーク／数学ワーク、
// 期限2026-08-31）が課題ページ・教材リストに残っていたため取り除く。
// 対象は初期データと特定できるものだけに限定する:
//  - canonical id（sakuya-summer-math / sakuya-japanese）
//  - 初期データの id（6202〜6205、その移行カスタム sakuya-custom-legacy1-6202〜6205）
//  - 名前が一致し、期限が2026-08-31のもの
//  - canonical（data/children.js 由来）で名前が一致し、期限が無いもの
// 本人が自分で追加した同名課題（期限が違う・カスタムで期限なし）は消さない。
// 冬休み課題（期限2027-01月）や壱凰側には一切触れない。
// 同期で古いデータが戻ってきても、読み取り時のフィルタで表示から消え、
// 起動時の物理削除（下記）でも毎回取り除く（冪等）。
// ============================================================
const SAKUYA_SUMMER_LEFTOVER_NAMES=['サマースクール','国語ワーク','理科ワーク','数学ワーク'];
const SAKUYA_SUMMER_CANONICAL_IDS=new Set(['sakuya-summer-math','sakuya-japanese']);
const SAKUYA_SUMMER_LEFTOVER_IDS=new Set([
 '6202','6203','6204','6205',
 'sakuya-custom-legacy1-6202','sakuya-custom-legacy1-6203',
 'sakuya-custom-legacy1-6204','sakuya-custom-legacy1-6205'
]);
function isSakuyaSummerLeftover(item,opts){
 if(!item||typeof item!=='object')return false;
 const id=String(item.id==null?'':item.id);
 if(SAKUYA_SUMMER_CANONICAL_IDS.has(id))return true;
 const title=String(item.title||item.name||'').trim();
 if(!SAKUYA_SUMMER_LEFTOVER_NAMES.includes(title))return false;
 if(SAKUYA_SUMMER_LEFTOVER_IDS.has(id))return true;
 if(item.deadline==='2026-08-31')return true;
 if(opts&&opts.canonical&&!item.deadline)return true;
 if(opts&&opts.summerSource)return true;
 return false;
}
function isSakuyaSummerMaterial(item){
 // 教材の初期データは id が sakuya-material-0〜3。本人が追加した教材は
 // Date.now() の id になるため、id＋名前の両方が初期データと一致するものだけ消す。
 if(!item||typeof item!=='object')return false;
 const initialIds=['sakuya-material-0','sakuya-material-1','sakuya-material-2','sakuya-material-3'];
 return initialIds.includes(String(item.id))&&SAKUYA_SUMMER_LEFTOVER_NAMES.includes(String(item.name||'').trim());
}
function cleanupSakuyaSummerLeftovers(){
 try{
  const cleanList=(key,predicate)=>{
   const raw=localStorage.getItem(key);
   if(raw==null)return;
   let list;try{list=JSON.parse(raw)}catch(e){return}
   if(!Array.isArray(list))return;
   const next=list.filter(it=>!predicate(it));
   if(next.length!==list.length)localStorage.setItem(key,JSON.stringify(next));
  };
  cleanList('stepup-assignment-custom-sakuya',it=>isSakuyaSummerLeftover(it));
  cleanList('stepup-assignments-sakuya',it=>isSakuyaSummerLeftover(it));
  cleanList('stepup-summer-assignments-sakuya',it=>isSakuyaSummerLeftover(it,{summerSource:true}));
  cleanList('stepup-materials-sakuya',isSakuyaSummerMaterial);
  const progressKey=assignmentProgressKey('sakuya');
  const rawProgress=localStorage.getItem(progressKey);
  if(rawProgress!=null){
   let states;try{states=JSON.parse(rawProgress)}catch(e){states=null}
   if(states&&typeof states==='object'&&!Array.isArray(states)){
    let changed=false;
    Object.keys(states).forEach(id=>{
     const st=states[id]||{};
     if(isSakuyaSummerLeftover({id,title:st.title,deadline:st.deadline},{canonical:true})){delete states[id];changed=true}
    });
    if(changed)localStorage.setItem(progressKey,JSON.stringify(states));
   }
  }
 }catch(e){console.error('朔埜の夏休み初期データの片付けに失敗しました',e)}
}
cleanupSakuyaSummerLeftovers();

function assignmentItems(id=current){
 const source=assignmentData?.[id]?.items||[];
 const saved=JSON.parse(localStorage.getItem(assignmentProgressKey(id))||'{}');
 const items=source.map(item=>({...item,...(saved[item.id]||{})}));
 // update85: 朔埜の夏休み初期データは canonical 側でも表示・計画から外す
 return id==='sakuya'?items.filter(item=>!isSakuyaSummerLeftover(item,{canonical:true})):items;
}
function saveAssignmentItems(id,items){
 const prev=JSON.parse(localStorage.getItem(assignmentProgressKey(id))||'{}');
 const states={};
 items.forEach(item=>{
  const before=prev[item.id]||{};
  const changed=before.status!==item.status||before.current!==item.current||before.progress!==item.progress||before.remaining!==item.remaining;
  states[item.id]={
   status:item.status,progress:item.progress,remaining:item.remaining,current:item.current,total:item.total,
   deadline:item.deadline,done:item.done,updatedAt:changed?new Date().toISOString():(before.updatedAt||null),
   title:item.title,subject:item.subject,note:item.note!=null?item.note:before.note,
   progressType:item.progressType||before.progressType,unit:item.unit||before.unit,
   completedAt:item.done?(item.completedAt||before.completedAt||new Date().toISOString()):null
  };
 });
 localStorage.setItem(assignmentProgressKey(id),JSON.stringify(states));
}
function normalizeAssignmentText(text){return String(text||'').replace(/[\s・：:（）()]/g,'').toLowerCase()}
function extractReportedPage(text,name){
 const normalizedName=normalizeAssignmentText(name),normalizedText=normalizeAssignmentText(text);
 const nameIndex=normalizedText.indexOf(normalizedName);
 const nearby=nameIndex>=0?normalizedText.slice(nameIndex+normalizedName.length,nameIndex+normalizedName.length+40):normalizedText;
 const range=nearby.match(/(?:p|ページ)?(\d+)(?:〜|-|~|から)(\d+)/);
 if(range)return Number(range[2]);
 const match=nearby.match(/(?:p|ページ)(\d+)|(?:p|ページまで|ページを)?(\d+)ページ/);
 return match?Number(match[1]||match[2]):null;
}
function getAssignmentsForChild(id){
 return ProgressEngine.getAll(id).map(it=>({
  id:it.id,name:it.title,
  deadline:toIsoDeadlineOrDefault(it.deadline),
  current:it.current!=null?it.current:(it.done?1:0),
  total:it.total!=null?it.total:1,
  category:it.categoryLabel,
  updatedAt:it.updatedAt||null
 }));
}
function syncLearningProgress(id,name,current,total){
 const normalizedName=normalizeAssignmentText(name);
 const items=assignmentItems(id),item=items.find(entry=>normalizeAssignmentText(entry.title)===normalizedName);
 if(item){
  item.current=current;
  item.status=Number(current)>=Number(total||100)?'completed':'in-progress';
  item.progress=Number(current)>=Number(total||100)?'完了':`P${current}まで完了`;
  item.remaining=Number(current)>=Number(total||100)?'なし':`P${current}以降`;
  saveAssignmentItems(id,items);
 }
 const materials=getMaterials(id),material=materials.find(entry=>normalizeAssignmentText(entry.name)===normalizedName);
 if(material){material.current=current;material.done=Number(current)>=Number(total||100);saveMaterials(materials)}
}
function assignmentForTask(taskTitle,id=current){
 const task=normalizeAssignmentText(taskTitle);
 return assignmentItems(id).find(item=>{
  const title=normalizeAssignmentText(item.title);
  return title&& (task.includes(title)||title.includes(task));
 });
}
function isWeekday(){return TODAY.getDay()>=1&&TODAY.getDay()<=5}
function assignmentAllowedForPlan(item,id=current){
 if(!isWeekday())return true;
 if(id==='iori')return !['リコーダー','家庭科'].includes(item.subject);
 if(id==='sakuya')return !['家庭科','技術','音楽','美術','保健体育','副教科'].includes(item.subject)&&item.category!=='holiday-project';
 return true;
}
function assignmentPriority(item){
 const ranks={submission:1,'school-homework':2,'test-study':3,'weak-point':4,'advanced-study':5};
 return ranks[item.category]||5;
}
function createTomorrowPlan(id=current){
 const items=assignmentItems(id).filter(item=>item.status!=='completed'&&assignmentAllowedForPlan(item,id));
 const assignmentEntries=items.map(item=>({
  assignmentId:item.id,
  subject:item.subject,
  title:item.title,
  status:item.status,
  remaining:item.remaining,
  priority:assignmentPriority(item),
  category:item.category
 }));
 // どこスタの復習候補(間違い直し)を、定期テストの次・苦手単元の前(優先度3.5)に挿入する。
 const dokosutaEntries=getDokosutaReviewCandidates(id).map(entry=>{
  const minutes=dokosutaReviewMinutes(entry);
  const base={
   assignmentId:null,
   dokosutaId:entry.id,
   subject:entry.subject,
   title:`どこスタ ${entry.unit||entry.subject}の間違い直し`,
   status:'in-progress',
   remaining:`${minutes}分`,
   priority:3.5,
   category:'dokosuta-review',
   minutes
  };
  const linked=[base];
  // 壱凰の場合、単元名が一致する新研究があれば、関連ページ確認の候補も追加する(ページ番号は推測しない)
  if(id==='iori'){
   const relatedResearch=items.find(it=>it.title&&it.title.includes('新研究')&&it.subject===entry.subject);
   if(relatedResearch){
    linked.push({
     assignmentId:null,
     dokosutaId:entry.id,
     subject:entry.subject,
     title:`新研究の${entry.unit||entry.subject}関連ページを確認`,
     status:'in-progress',
     remaining:'ページ番号は本人が確認',
     priority:3.6,
     category:'dokosuta-research-link',
     minutes:20
    });
   }
  }
  return linked;
 }).flat();
 // 家庭教師 数学Day：10件を一度に出さず、最も番号の小さい未完了Dayだけを候補にする。
 const tutorMathEntries=[];
 if(id==='iori'){
  const allCustom=ProgressEngine.getAll('iori');
  let nextMathDay=null;
  for(let day=1;day<=IORI_TUTOR_MATH_TOTAL_DAYS;day++){
   const item=allCustom.find(x=>x.id===tutorMathItemId(day));
   if(item&&!item.done){nextMathDay=item;break}
  }
  if(nextMathDay){
   tutorMathEntries.push({
    assignmentId:nextMathDay.id,
    subject:'数学',
    title:nextMathDay.title,
    status:nextMathDay.status,
    remaining:nextMathDay.remaining||'10問（計算8問・応用2問）',
    priority:2,
    category:'school-homework'
   });
  }
 }
 const merged=[...assignmentEntries,...tutorMathEntries,...dokosutaEntries];
 return merged.sort((a,b)=>a.priority-b.priority);
}
function saveTomorrowPlan(id=current){
 const plan=createTomorrowPlan(id);
 localStorage.setItem(nextPlanKey(id),JSON.stringify({date:PLAN_DATE,childName:assignmentData[id]?.childName,items:plan}));
 return plan;
}
function assignmentStepText(id=current,additionalProgress=''){
 // Sprint 22: 課題名はgetTodayCheckedAssignmentTitles()だけを使う。
 // canonicalItems/assignmentItems()/教科名/次の課題などから推測しない。
 const titles=getTodayCheckedAssignmentTitles(id);
 if(titles.length)return `${titles.join('・')}に取り組み、${titles.length}個のミッションを進めました。`;
 if(additionalProgress)return `${additionalProgress.slice(0,40)}を記録し、昨日より一歩進んだ。`;
 return '今日できたことを一つ振り返った。';
}

// ============================================================
// Sprint 14: 共通進捗エンジン Ver.1
// 「データは共通・表示は子どもごと」という方針で、
// 既存の assignmentItems()/saveAssignmentItems()（＝window.StepUpData.assignments
// をベースにした②の仕組み）をそのまま正のデータ源として使い、そこに乗らない
// 項目だけを「カスタム項目」として別キーで補う。
// 各画面（ホーム・課題・教材・成長・AIコーチ・学習報告）は、この
// ProgressEngine.getAll(childId) / updateItem(childId, itemId, patch) を経由して
// 同じデータを参照する。
// ============================================================
const ASSIGNMENT_CATEGORY_LABELS={
 'submission':'提出期限','school-homework':'学校の宿題','test-study':'定期テスト対策',
 'weak-point':'苦手単元','advanced-study':'発展学習','holiday-project':'長期休み課題'
};
function categoryLabel(category){return ASSIGNMENT_CATEGORY_LABELS[category]||category||'課題'}
function customAssignmentKey(id){return 'stepup-assignment-custom-'+id}
function getCustomAssignments(id){
 try{const list=JSON.parse(localStorage.getItem(customAssignmentKey(id))||'[]');return Array.isArray(list)?list:[]}
 catch(e){console.error('ProgressEngine: カスタム課題の読み込みに失敗しました',e);return []}
}
function saveCustomAssignments(id,list){
 try{localStorage.setItem(customAssignmentKey(id),JSON.stringify(list))}
 catch(e){console.error('ProgressEngine: カスタム課題の保存に失敗しました',e)}
}
function toIsoDeadlineOrDefault(deadline){
 if(deadline&&/^\d{4}-\d{2}-\d{2}$/.test(deadline))return deadline;
 return '2026-08-31';
}

// ============================================================
// Sprint 23: 提出期限ページ 共通ロジック
// 期限の判定・並び順・AI学習計画向けデータ取得は、すべてここに集約する。
// ============================================================
const DEADLINE_CATEGORY_LABELS={overdue:'期限切れ・未完了',today:'今日まで',within3:'3日以内',within7:'7日以内',later:'それ以降',none:'期限未設定',done:'完了済み'};
const DEADLINE_GROUP_ORDER=['overdue','today','within3','within7','later','none','done'];
const DEADLINE_PRIORITY_RANK={overdue:1,today:2,within3:3,within7:4,later:5,none:6,done:7};
function todayDateOnly(){return new Date(TODAY)}
function parseDeadlineDateOnly(deadline){
 if(!deadline||!/^\d{4}-\d{2}-\d{2}$/.test(deadline))return null;
 const parts=deadline.split('-').map(Number);
 return new Date(parts[0],parts[1]-1,parts[2]);
}
function formatDeadlineMonthDay(dateObj){return `${dateObj.getMonth()+1}月${dateObj.getDate()}日`}
// 日付の時刻部分を使わず、年月日だけで日数差を出す（1日ずれ防止）
function deadlineInfo(deadline,done){
 if(done)return {category:'done',label:'完了',daysRemaining:null};
 const dl=parseDeadlineDateOnly(deadline);
 if(!dl)return {category:'none',label:'期限未設定',daysRemaining:null};
 const diffDays=Math.round((dl-todayDateOnly())/86400000);
 if(diffDays<0)return {category:'overdue',label:'期限切れ',daysRemaining:diffDays};
 if(diffDays===0)return {category:'today',label:'今日まで',daysRemaining:0};
 if(diffDays<=3)return {category:'within3',label:`あと${diffDays}日`,daysRemaining:diffDays};
 if(diffDays<=7)return {category:'within7',label:`あと${diffDays}日`,daysRemaining:diffDays};
 return {category:'later',label:formatDeadlineMonthDay(dl)+'まで',daysRemaining:diffDays};
}
function resolveProgressType(item){
 if(item.progressType)return item.progressType;
 if(item.total!=null)return 'numeric';
 if(item.progress||item.remaining)return 'status';
 return 'check';
}
// AI学習計画などが参照するための共通データ取得（今回は取得のみ。生成ロジックは変更しない）
function getPendingDeadlineAssignments(childId){
 return ProgressEngine.getAll(childId)
  .filter(a=>!a.done)
  .map(a=>{
   const info=deadlineInfo(a.deadline,a.done);
   return {
    assignmentId:a.id,
    title:a.title,
    subject:a.subject||'',
    dueDate:a.deadline||null,
    daysRemaining:info.daysRemaining,
    progress:a.current!=null?a.current:null,
    remaining:(a.total!=null&&a.current!=null)?Math.max(0,a.total-a.current):null,
    status:a.progress||a.status||'',
    category:info.category,
    label:info.label,
    priority:DEADLINE_PRIORITY_RANK[info.category]
   };
  })
  .sort((a,b)=>a.priority-b.priority||((a.daysRemaining??999)-(b.daysRemaining??999)));
}
function formatUpdatedAt(iso){
 if(!iso)return'まだ更新されていません';
 const d=new Date(iso);
 if(isNaN(d.getTime()))return'まだ更新されていません';
 return `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}更新`;
}
const PROGRESS_STATUS_RANK={'not-started':0,'in-progress':1,'completed':2};
function mergeStatusRank(a,b){return (PROGRESS_STATUS_RANK[a]||0)>=(PROGRESS_STATUS_RANK[b]||0)?a:b}
function mergeMaxNumber(a,b){
 const an=Number(a),bn=Number(b),av=Number.isFinite(an)?an:null,bv=Number.isFinite(bn)?bn:null;
 if(av===null)return bv;if(bv===null)return av;return Math.max(av,bv);
}
// 旧データのタイトル → canonicalの課題ID（自動一致では拾えない組み合わせのみ明示指定）
const LEGACY_TITLE_TO_CANONICAL_ID={
 iori:{'社会 新研究':'iori-social-research','英語 新研究':'iori-english-research','ジョイフルワーク':'iori-joyful-work'},
 sakuya:{
  'くり返し語順トレーニング':'sakuya-word-order-training','繰り返し語順トレーニング':'sakuya-word-order-training',
  '小学英単語':'sakuya-elementary-english-words',
  '家庭科ハンドノート':'sakuya-home-economics-handnote','ハンドノート':'sakuya-home-economics-handnote',
  'サマースクール':'sakuya-summer-math','数学の友':'sakuya-summer-math',
  '国語ワーク':'sakuya-japanese','国語語句学習':'sakuya-japanese',
  '漢字スキル':'sakuya-kanji-skill',
  '今の私にできること':'sakuya-ima-dekiru','今の私に出来ること':'sakuya-ima-dekiru',
  '木工作品':'sakuya-woodwork','木工作品 アイデアスケッチ':'sakuya-woodwork',
  '雅楽':'sakuya-gagaku','雅楽について調べる':'sakuya-gagaku',
  'Keynote':'sakuya-keynote','Keynote下書き':'sakuya-keynote',
  '防災レポート':'sakuya-disaster-report'
 }
};
function resolveCanonicalIdByTitle(childId,title){
 const map=LEGACY_TITLE_TO_CANONICAL_ID[childId]||{};
 if(map[title])return map[title];
 const norm=normalizeAssignmentText(title);
 if(!norm)return null;
 const items=(assignmentData?.[childId]?.items)||[];
 const found=items.find(it=>{const n=normalizeAssignmentText(it.title);return n&&(n.includes(norm)||norm.includes(n))});
 return found?found.id:null;
}
function progressMigratedKey(id){return 'stepup-progress-migrated-'+id+'-v2'}
function progressBackupKey(id){return 'stepup-progress-backup-'+id}
function migrateProgressIfNeeded(id){
 if(localStorage.getItem(progressMigratedKey(id)))return;
 try{
  const backup={
   migratedAt:new Date().toISOString(),
   legacy1_assignments:localStorage.getItem('stepup-assignments-'+id),
   legacy2_progress:localStorage.getItem(assignmentProgressKey(id)),
   legacy3_summerAssignments:id==='sakuya'?localStorage.getItem('stepup-summer-assignments-sakuya'):null
  };
  localStorage.setItem(progressBackupKey(id),JSON.stringify(backup));
 }catch(e){console.error('ProgressEngine: バックアップの保存に失敗しました',e)}

 const items=assignmentItems(id);
 const customs=getCustomAssignments(id);

 function upsertCanonical(canonicalId,patch){
  const item=items.find(it=>it.id===canonicalId);
  if(!item)return false;
  item.status=mergeStatusRank(item.status,patch.status||'not-started');
  item.current=mergeMaxNumber(item.current,patch.current);
  item.total=item.total!=null?item.total:patch.total;
  item.deadline=item.deadline||patch.deadline||null;
  if(patch.progress)item.progress=patch.progress;
  if(patch.remaining)item.remaining=patch.remaining;
  if(item.status==='completed'){
   if(item.total!=null)item.current=item.total;
   if(!patch.progress&&(!item.progress||item.progress==='未着手'))item.progress='完了';
   item.remaining='なし';
  }
  item.done=item.status==='completed';
  return true;
 }
 function upsertCustom(sourceId,title,patch){
  const customId=id+'-custom-'+sourceId;
  const exists=customs.find(c=>c.id===customId);
  if(exists){
   exists.status=mergeStatusRank(exists.status,patch.status||'not-started');
   exists.current=mergeMaxNumber(exists.current,patch.current);
   exists.total=exists.total!=null?exists.total:patch.total;
   exists.done=exists.status==='completed';
  }else{
   customs.push({
    id:customId,subject:patch.subject||'',title,scope:patch.scope||'',
    deadline:patch.deadline||'',category:patch.category||'',
    status:patch.status||'not-started',current:patch.current??null,total:patch.total??null,
    progress:patch.progress||'',remaining:patch.remaining||'',done:(patch.status||'not-started')==='completed',
    source:'sprint13-14-migration'
   });
  }
 }

 // 旧①（stepup-assignments-{id}、ページ数ベース）を統合
 try{
  const legacy1=JSON.parse(localStorage.getItem('stepup-assignments-'+id)||'[]');
  legacy1.forEach(entry=>{
   if(id==='sakuya'&&isSakuyaSummerLeftover({id:entry.id,name:entry.name,deadline:entry.deadline}))return;
   const total=Number(entry.total)||null,cur=Number(entry.current)||0;
   const status=total&&cur>=total?'completed':(cur>0?'in-progress':'not-started');
   const canonicalId=resolveCanonicalIdByTitle(id,entry.name);
   const patch={status,current:cur,total,deadline:entry.deadline,category:entry.category};
   if(!canonicalId||!upsertCanonical(canonicalId,patch)){
    upsertCustom('legacy1-'+entry.id,entry.name,patch);
   }
  });
 }catch(e){console.error('ProgressEngine: 旧①の統合に失敗しました',e)}

 // 旧③（sakuyaの夏休み課題、自由記述＋完了チェック）を統合
 if(id==='sakuya'){
  try{
   const legacy3=JSON.parse(localStorage.getItem('stepup-summer-assignments-sakuya')||'[]');
   legacy3.forEach(entry=>{
    if(isSakuyaSummerLeftover({id:entry.id,name:entry.name,deadline:entry.deadline},{summerSource:true}))return;
    const status=entry.done?'completed':(entry.progress&&entry.progress.trim()?'in-progress':'not-started');
    const canonicalId=resolveCanonicalIdByTitle('sakuya',entry.name);
    const patch={status,progress:entry.progress,deadline:entry.deadline,subject:entry.subject,scope:entry.scope};
    if(!canonicalId||!upsertCanonical(canonicalId,patch)){
     upsertCustom('legacy3-'+entry.id,entry.name,patch);
    }
   });
  }catch(e){console.error('ProgressEngine: 旧③の統合に失敗しました',e)}
 }

 saveAssignmentItems(id,items);
 saveCustomAssignments(id,customs);
 localStorage.setItem(progressMigratedKey(id),'true');
 console.log(`ProgressEngine: ${id} の移行が完了しました`,{items,customs});
}
const IORI_TUTOR_PHYSICS_TOTAL_DAYS=14;
function tutorPhysicsItemId(day){return `iori-custom-tutor-physics-day-${String(day).padStart(2,'0')}`}
function ensureIoriTutorPhysicsItems(){
 const customs=getCustomAssignments('iori');
 let changed=false;
 for(let day=1;day<=IORI_TUTOR_PHYSICS_TOTAL_DAYS;day++){
  const id=tutorPhysicsItemId(day);
  if(!customs.some(c=>c.id===id)){
   customs.push({
    id,subject:'理科',title:`家庭教師 物理 Day${day}`,scope:'',deadline:'',
    category:'school-homework',status:'not-started',current:null,total:null,
    progress:'',remaining:'',done:false,source:'sprint15-tutor-physics'
   });
   changed=true;
  }
 }
 if(changed)saveCustomAssignments('iori',customs);
}
const IORI_TUTOR_MATH_TOTAL_DAYS=10;
const IORI_TUTOR_MATH_DAY_NOTES={
 1:'因数分解の利用（基本）＆ 数の問題',
 2:'因数分解の利用（公式の活用）＆ 連続する整数の問題',
 3:'平方根の考え方の利用 ＆ 面積（図形）の問題',
 4:'平方完成を利用する解き方 ＆ 道幅（図形）の問題',
 5:'解の公式の利用（基本形）＆ 箱の容積の問題',
 6:'解の公式の利用（整理・約分が必要な形）＆ 動点と面積の問題',
 7:'式の展開・整理が必要な二次方程式 ＆ 関数との融合問題',
 8:'さまざまな二次方程式の計算 ＆ 物理・運動（ボールの高さ）の問題',
 9:'総合計算演習① ＆ 売上・割合の問題',
 10:'総合計算演習② ＆ 直角三角形と三平方の融合問題'
};
function tutorMathItemId(day){return `iori-custom-tutor-math-day-${String(day).padStart(2,'0')}`}
function ensureIoriTutorMathItems(){
 const customs=getCustomAssignments('iori');
 let changed=false;
 for(let day=1;day<=IORI_TUTOR_MATH_TOTAL_DAYS;day++){
  const id=tutorMathItemId(day);
  if(!customs.some(c=>c.id===id)){
   customs.push({
    id,subject:'数学',title:`家庭教師 数学 Day${day}`,scope:'',deadline:'',
    category:'school-homework',status:'not-started',current:null,total:null,
    progress:'',remaining:'',done:false,
    note:`中学3年 数学「二次方程式（計算＋応用）」10日間完成ドリル：${IORI_TUTOR_MATH_DAY_NOTES[day]}（計算8問・応用2問・全10問）`,
    source:'sprint84-tutor-math'
   });
   changed=true;
  }
 }
 if(changed)saveCustomAssignments('iori',customs);
}
const ProgressEngine={
 getAll(id){
  migrateProgressIfNeeded(id);
  if(id==='iori'){ensureIoriTutorPhysicsItems();ensureIoriTutorMathItems();}
  const canonical=assignmentItems(id).map(it=>({
   id:it.id,childId:id,subject:it.subject,title:it.title,category:it.category,
   categoryLabel:categoryLabel(it.category),priority:it.priority,status:it.status,
   done:it.done!=null?it.done:it.status==='completed',
   progress:it.progress||'',remaining:it.remaining||'',
   current:it.current!=null?it.current:null,total:it.total!=null?it.total:null,
   deadline:it.deadline||null,updatedAt:it.updatedAt||null,
   note:it.note||'',progressType:it.progressType||null,unit:it.unit||null,
   completedAt:it.completedAt||null,isCustom:false
  }));
  const customs=getCustomAssignments(id).map(c=>({
   id:c.id,childId:id,subject:c.subject||'',title:c.title,category:c.category||'',
   categoryLabel:categoryLabel(c.category),priority:c.priority||5,status:c.status||'not-started',
   done:c.done!=null?c.done:c.status==='completed',
   progress:c.progress||'',remaining:c.remaining||'',
   current:c.current!=null?c.current:null,total:c.total!=null?c.total:null,
   deadline:c.deadline||null,missionDate:c.missionDate||null,updatedAt:c.updatedAt||null,
   note:c.note||'',progressType:c.progressType||null,unit:c.unit||null,
   completedAt:c.completedAt||null,scope:c.scope||'',source:c.source||'',isCustom:true
  }));
  const all=canonical.concat(customs);
  // update85: 同期で戻ってきた夏休み初期データも表示・集計から外す
  return id==='sakuya'?all.filter(it=>!isSakuyaSummerLeftover(it)):all;
 },
 updateItem(id,itemId,patch){
  if(String(itemId).includes('-custom-')){
   const customs=getCustomAssignments(id);
   const item=customs.find(c=>c.id===itemId);
   if(item){
    Object.assign(item,patch);
    if(patch.status||patch.done!=null)item.done=patch.done!=null?patch.done:item.status==='completed';
    item.completedAt=item.done?(item.completedAt||new Date().toISOString()):null;
    item.updatedAt=new Date().toISOString();
    saveCustomAssignments(id,customs);
   }
   return;
  }
  const items=assignmentItems(id);
  const item=items.find(it=>it.id===itemId);
  if(item){
   Object.assign(item,patch);
   if(patch.status||patch.done!=null)item.done=patch.done!=null?patch.done:item.status==='completed';
   item.completedAt=item.done?(item.completedAt||new Date().toISOString()):null;
   saveAssignmentItems(id,items);
  }
 }
};

const SYNC_META_KEY='stepup-sync-meta-v1';
const SYNC_KEYS_PREFIX='stepup-';
let syncBusy=false;
function syncEligibleKeys(){
 const keys=[];
 for(let i=0;i<localStorage.length;i++){
  const k=localStorage.key(i);
  if(k&&k.startsWith(SYNC_KEYS_PREFIX)&&k!==SYNC_META_KEY)keys.push(k);
 }
 return keys;
}
function getSyncMeta(){try{return JSON.parse(localStorage.getItem(SYNC_META_KEY)||'{}')}catch{return {}}}
function setSyncMeta(meta){localStorage.setItem(SYNC_META_KEY,JSON.stringify(meta))}
function setSyncStatus(text,state=''){
 const el=document.querySelector('#syncStatus'),panel=el?.closest('.sync-panel');
 if(el)el.textContent=text;
 if(panel){panel.classList.toggle('is-online',state==='online');panel.classList.toggle('is-offline',state==='offline')}
}
// Sprint 46: GitHub Pagesには /api/state のバックエンドが存在しないため、
// サーバー同期機能(familySync)は完全に無効化し、常にlocalStorageのみで動作させる。
// 呼び出しループ(2.5秒ごとの再試行)と、/api/stateへの通信自体を停止する。
// 既存の課題進捗・マイルールカード・ホーム画面連動はすべてlocalStorage経由のため、影響しない。
async function familySync(){
 setSyncStatus('この端末内に保存中（サーバー同期は無効）','offline');
}
window.addEventListener('load',()=>{familySync()});

const gradeSubjects=['国語','数学','英語','理科','社会','音楽','美術','保体','技家'];
function initGradeInputs(){
 const box=document.querySelector('#gradeInputs'); if(!box)return;
 const saved=JSON.parse(localStorage.getItem('stepup-iori-grades')||'{}');
 box.innerHTML=gradeSubjects.map(s=>`<label>${s}<input type="number" min="1" max="5" inputmode="numeric" data-grade="${s}" value="${saved[s]||''}" placeholder="-" aria-label="${s}の内申点"></label>`).join('');
 box.querySelectorAll('input').forEach(i=>i.addEventListener('input',updateGradeTotal)); updateGradeTotal();
}
function updateGradeTotal(){
 const inputs=[...document.querySelectorAll('#gradeInputs input')],values=inputs.map(i=>Number(i.value)).filter(v=>v>=1&&v<=5);
 const total=document.querySelector('#gradeTotal'); if(total)total.textContent=values.length===9?`${values.reduce((a,b)=>a+b,0)} / 45`:`${values.length}教科 入力済み`;
}
document.querySelector('#saveGrades')?.addEventListener('click',()=>{
 const values={};document.querySelectorAll('#gradeInputs input').forEach(i=>{if(i.value)values[i.dataset.grade]=Number(i.value)});localStorage.setItem('stepup-iori-grades',JSON.stringify(values));
 const status=document.querySelector('#gradeSaveStatus');if(status){status.textContent='保存しました';setTimeout(()=>status.textContent='',1800)} updateGradeTotal();
});
window.addEventListener('load',initGradeInputs);

const select=document.querySelector('#select'),mission=document.querySelector('#mission'),family=document.querySelector('#family'),materialsScreen=document.querySelector('#materials'),growthScreen=document.querySelector('#growth'),plannerScreen=document.querySelector('#planner'),reportScreen=document.querySelector('#report');let current='iori';
function show(el){document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));el.classList.add('active');el.classList.toggle('sakuya-theme',current==='sakuya');scrollTo(0,0)}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{if(b.dataset.view==='family')openFamily();else{current=b.dataset.view;render();show(mission)}});
back.onclick=()=>show(select);familyBack.onclick=()=>show(select);
document.querySelector('#planModeManualBtn')?.addEventListener('click',()=>{openPlanner();setPlannerMode('manual');renderManualPlanList();populateManualPlanAssignmentSelect()});
document.querySelector('#planModeAiBtn')?.addEventListener('click',()=>{openPlanner();setPlannerMode('ai')});
function openFamily(){renderFamily();show(family)}
document.querySelectorAll('[data-family-nav]').forEach(button=>button.onclick=()=>{const destination=button.dataset.familyNav;if(destination==='family'){document.querySelectorAll('[data-family-nav]').forEach(x=>x.classList.toggle('active',x===button));return}current=destination;render();show(mission)});
function key(){return 'stepup-v4-'+PLAN_DATE+'-'+current}
  function firebaseCheckRef(){
    const f=window.stepUpFirebase,u=f?.auth?.currentUser;
 return f?.firestoreReady && u ? f.doc(f.db,"users",u.uid,"scheduleChecks",key()) : null;
  }
  // 【同期統合 2026-10-29】チェック・計画の同期は stepup-sync.js の
  // 全データ同期(users/{uid}/kv)に一本化した。localStorage への保存は
  // 呼び出し側で完了しており、stepup-sync.js が変更を検知して送信する。
  // 旧 scheduleChecks ドキュメントへの書き込み・購読は、値の競合を
  // 避けるため停止する(関数名と呼び出し側はそのまま残す)。
  async function saveChecksToFirebase(saved){
    if(window.StepUpSync&&window.StepUpSync.pushKey)window.StepUpSync.pushKey(key());
  }
 async function savePlanToFirebase(saved){
    if(window.StepUpSync&&window.StepUpSync.pushKey)window.StepUpSync.pushKey(key());
  }
  function startCheckSync(){
    if(window.StepUpSync&&window.StepUpSync.start)window.StepUpSync.start();
  }
// Sprint 18: 当日の計画（チェック項目）と課題IDの明示的な対応表。
// 実行時の文字列検索は行わず、あらかじめ決めた1:1の対応のみを使う。
// 対応表に無いタイトルはassignmentId=nullとなり、課題へは一切反映されない。
const TASK_ASSIGNMENT_MAP={
 iori:{
  '英語 新研究':'iori-english-research',
  'ジョイフルワーク':'iori-joyful-work',
  '社会 新研究':'iori-social-research',
  '数学 新研究':'iori-custom-legacy1-6101',
  'ことばのきまり':'iori-custom-legacy1-6103'
 },
 sakuya:{}
};
function taskAssignmentId(title,childId=current){return (TASK_ASSIGNMENT_MAP[childId]||{})[title]||null}

// Sprint 75: スケジュール項目の色分類。既存のtitle文字列だけから安全に判定する。
// 新しい必須フィールドは追加しない。教科による色分けはしない(通常学習は常に青)。
const SCHEDULE_CATEGORY_LABELS={morning:'朝活',night:'夜活',exercise:'筋トレ',outing:'外出',study:'学習'};
function classifyScheduleCategory(title){
 const t=String(title||'');
 if(/朝活/.test(t))return 'morning';
 if(/筋トレ/.test(t))return 'exercise';
 // Sprint 87: 生活予定・学校予定も、既存の「外出」と同じ系統色(outing)として扱う。教科色にはしない。
 if(/外出|移動|朝食|昼食|夕食|休憩|学校|部活|オンライン/.test(t))return 'outing';
 if(/夜活|確認テスト|課題テスト対策|復習テスト/.test(t))return 'night';
 return 'study';
}
function activeTasks(childId=current){
 const k='stepup-v4-'+PLAN_DATE+'-'+childId;
 const saved=JSON.parse(localStorage.getItem(k)||'{}');
 const base=saved.customTasks||data[childId].tasks;
 // Sprint 66: 5番目の要素(メタ情報)に対応。無ければ空オブジェクトとして扱う(後方互換)。
 // meta.archived=trueの項目は「計画から外された」ものとして、表示からは除外する(物理削除はしない)。
 const studyTasks=base
  .map(t=>t.length>=4?t:[t[0],t[1],t[2],taskAssignmentId(t[1],childId)])
  .filter(t=>!(t[4]&&t[4].archived));
 // Sprint 50: 固定予定(部活・外出など)を、今日の予定として学習予定と時系列でマージする。
 const dk=dateKey(TODAY);
 const events=getEventsForDate(dk,childId).map(e=>[e.startTime||'',e.title,e.endTime&&e.startTime?`${e.startTime}〜${e.endTime}`:'',null,EVENT_CATEGORY_LABELS[e.category]||'予定',e.id]);
 const merged=[...studyTasks.map(t=>[t[0],t[1],t[2],t[3],null,null,t[4]||null]),...events.map(e=>[...e,null])];
 merged.sort((a,b)=>(a[0]||'99:99').localeCompare(b[0]||'99:99'));
 return merged;
}
// Sprint 85: タスクのリアクション識別キー。配列インデックスは使わない。
// 優先順位：①課題IDがあればassignment:ID ②無ければcontent:時刻|タイトル|所要時間
function taskReactionKey(t){
 if(t[3])return `assignment:${t[3]}`;
 return `content:${t[0]||''}|${t[1]||''}|${t[2]||''}`;
}
function familyReactionsKey(childId){return `stepup-family-reactions-${dateKey(TODAY)}-${childId}`}
function getFamilyReactions(childId){
 try{const v=JSON.parse(localStorage.getItem(familyReactionsKey(childId))||'{}');return (v&&typeof v==='object')?v:{}}
 catch(e){return {}}
}
// 保護者が👍を押す/解除する。1タスク1リアクション、押すと付き、もう一度押すと外れる。
// (Sprint87以降のUIはsetFamilyReaction/removeFamilyReactionを使うが、既存呼び出しとの互換のため残す)
function toggleFamilyReaction(childId,taskKey){
 const reactions=getFamilyReactions(childId);
 if(reactions[taskKey]&&reactions[taskKey].liked){
  delete reactions[taskKey];
 }else{
  reactions[taskKey]={liked:true,updatedAt:new Date().toISOString()};
 }
 localStorage.setItem(familyReactionsKey(childId),JSON.stringify(reactions));
 return reactions;
}
// Sprint 87: 応援リアクションの種類・定型コメント一覧
const FAMILY_REACTION_TYPES=[
 {id:'like',emoji:'👍',label:'いいね'},
 {id:'hanamaru',emoji:'🌸',label:'はなまる'},
 {id:'sugoi',emoji:'🔥',label:'すごい！'},
 {id:'fight',emoji:'💪',label:'ファイト'},
 {id:'congrats',emoji:'🎉',label:'おめでとう'}
];
const FAMILY_COMMENT_PRESETS=[
 'よく頑張ったね！',
 'この調子で頑張って！',
 '最後までできてすごい！',
 '毎日続けられているね！',
 'あと少し、応援してるよ！'
];
// 未完了タスクに応援を送る場合は、完了した時専用の言い回し(「最後までできてすごい！」)を除く。
// 保存済みコメントの判定には従来どおり FAMILY_COMMENT_PRESETS 全体を使う。
function familyCommentPresetsFor(isDone){
 return isDone?FAMILY_COMMENT_PRESETS:FAMILY_COMMENT_PRESETS.filter(c=>c!=='最後までできてすごい！');
}
// 保存データを表示用に正規化する。既存の{liked:true}のみのデータは、
// reaction:'like'（👍いいね）として安全に読み替える(後方互換)。
function normalizeFamilyReactionEntry(entry){
 if(!entry)return null;
 if(entry.reaction)return {reaction:entry.reaction,comment:entry.comment||'',updatedAt:entry.updatedAt};
 if(entry.liked)return {reaction:'like',comment:'',updatedAt:entry.updatedAt};
 return null;
}
function familyReactionMeta(reactionId){return FAMILY_REACTION_TYPES.find(r=>r.id===reactionId)||FAMILY_REACTION_TYPES[0]}
// リアクション+コメントを保存(上書き)する。customTasks/checksには一切保存しない。
function setFamilyReaction(childId,taskKey,reactionId,comment){
 const reactions=getFamilyReactions(childId);
 reactions[taskKey]={reaction:reactionId,comment:(comment||'').slice(0,50),updatedAt:new Date().toISOString()};
 localStorage.setItem(familyReactionsKey(childId),JSON.stringify(reactions));
 return reactions;
}
// リアクションを解除(削除)する。
function removeFamilyReaction(childId,taskKey){
 const reactions=getFamilyReactions(childId);
 delete reactions[taskKey];
 localStorage.setItem(familyReactionsKey(childId),JSON.stringify(reactions));
 return reactions;
}
// 2つの日程配列を比較し、同一内容(時刻・タイトル・所要時間が一致)のタスクへ
// チェック状態を引き継ぐ。並び替え・追加・アーカイブの前後で、内容ベースに
// チェックがズレないようにするための共通ヘルパー。
function remapChecksByContent(oldTasks,oldChecks,newTasks){
 const newChecks={};
 newTasks.forEach((t,newIndex)=>{
  const oldIndex=oldTasks.findIndex(o=>o[0]===t[0]&&o[1]===t[1]&&o[2]===t[2]);
  if(oldIndex>-1&&oldChecks&&oldChecks[oldIndex])newChecks[newIndex]=true;
 });
 return newChecks;
}

// ============================================================
// Sprint 66: 今日の計画(customTasks)の安全な操作関数群。
// ・5番目の要素(メタ情報)に対応。無ければ空オブジェクトとして扱う。
// ・物理削除は行わず、meta.archived=trueで非表示にする。
// ・並び替え・追加のたびに、内容一致でチェック状態を再マッピングする。
// ============================================================
function getRawCustomTasks(){
 const saved=JSON.parse(localStorage.getItem(key())||'{}');
 const base=saved.customTasks||data[current].tasks;
 return base.map(t=>t.length>=5?[t[0],t[1],t[2],t[3],{...t[4]}]:(t.length>=4?[t[0],t[1],t[2],t[3],{}]:[t[0],t[1],t[2],taskAssignmentId(t[1]),{}]));
}
// customTasksを書き換える際、変更前後の表示順(activeTasks())を比較し、
// チェック状態を内容一致で自動的に引き継ぐ。呼び出し側でchecksを個別に触る必要はない。
function saveRawCustomTasks(newRawTasks){
 const saved=JSON.parse(localStorage.getItem(key())||'{}');
 const oldTasks=activeTasks();
 const oldChecks=saved.checks||{};
 saved.customTasks=newRawTasks;
 localStorage.setItem(key(),JSON.stringify(saved));
 const newTasks=activeTasks();
 saved.checks=remapChecksByContent(oldTasks,oldChecks,newTasks);
 localStorage.setItem(key(),JSON.stringify(saved));
 savePlanToFirebase(saved);
}
// 指定した課題IDが、今日の計画に(アーカイブされていない状態で)既に登録済みかどうか。
function isAssignmentInTodayPlan(assignmentId){
 if(!assignmentId)return false;
 return getRawCustomTasks().some(t=>t[3]===assignmentId&&!(t[4]&&t[4].archived));
}
// 課題を今日の計画へ追加する。重複していれば追加せずfalseを返す。
function addAssignmentToTodayPlan(assignmentId,title,startTime,durationMinutes,meta={}){
 if(isAssignmentInTodayPlan(assignmentId))return false;
 const raw=getRawCustomTasks();
 raw.push([startTime||'19:00',title,`${durationMinutes||30}分`,assignmentId,{
  archived:false,
  pageStart:meta.pageStart!=null?meta.pageStart:null,
  pageEnd:meta.pageEnd!=null?meta.pageEnd:null,
  problemRange:meta.problemRange||'',
  memo:meta.memo||'',
  updatedAt:new Date().toISOString()
 }]);
 saveRawCustomTasks(raw);
 return true;
}
// 今日の計画から外す(物理削除せず、meta.archived=trueにするだけ)。
function archiveTodayPlanTask(rawIndex){
 const raw=getRawCustomTasks();
 if(!raw[rawIndex])return;
 raw[rawIndex][4]=raw[rawIndex][4]||{};
 raw[rawIndex][4].archived=true;
 raw[rawIndex][4].updatedAt=new Date().toISOString();
 saveRawCustomTasks(raw);
}
// 生配列内で隣接する2項目を入れ替える(「上へ」「下へ」)。チェック状態も内容一致で自動的に追従する。
function moveTodayPlanTask(rawIndex,direction){
 const raw=getRawCustomTasks();
 const targetIndex=rawIndex+direction;
 if(targetIndex<0||targetIndex>=raw.length)return;
 [raw[rawIndex],raw[targetIndex]]=[raw[targetIndex],raw[rawIndex]];
 saveRawCustomTasks(raw);
}
// 自由な予定(既存課題に紐付かない手入力の予定)を今日の計画へ追加する。
function addFreeTaskToTodayPlan(title,startTime,durationMinutes,meta={}){
 const raw=getRawCustomTasks();
 raw.push([startTime||'19:00',title,`${durationMinutes||30}分`,null,{
  archived:false,memo:meta.memo||'',updatedAt:new Date().toISOString()
 }]);
 saveRawCustomTasks(raw);
}
// 今日の計画にある項目(アーカイブ含む)を編集する(時刻・所要時間・ページ範囲・メモ)。
function updateTodayPlanTask(rawIndex,patch){
 const raw=getRawCustomTasks();
 if(!raw[rawIndex])return;
 if(patch.startTime!=null)raw[rawIndex][0]=patch.startTime;
 if(patch.title!=null)raw[rawIndex][1]=patch.title;
 if(patch.durationMinutes!=null)raw[rawIndex][2]=`${patch.durationMinutes}分`;
 raw[rawIndex][4]=raw[rawIndex][4]||{};
 if(patch.pageStart!==undefined)raw[rawIndex][4].pageStart=patch.pageStart;
 if(patch.pageEnd!==undefined)raw[rawIndex][4].pageEnd=patch.pageEnd;
 if(patch.problemRange!==undefined)raw[rawIndex][4].problemRange=patch.problemRange;
 if(patch.memo!==undefined)raw[rawIndex][4].memo=patch.memo;
 raw[rawIndex][4].updatedAt=new Date().toISOString();
 saveRawCustomTasks(raw);
}

// ============================================================
// Sprint 66: 「自分で計画を作る」タブの描画・操作
// ============================================================
function renderManualPlanList(){
 renderTodayNyushiMissionBanner();
 const listEl=document.querySelector('#manualPlanList');
 if(!listEl)return;
 const raw=getRawCustomTasks();
 const visibleEntries=raw.map((t,i)=>({t,i})).filter(({t})=>!(t[4]&&t[4].archived));
 if(!visibleEntries.length){
  listEl.innerHTML='<div class="empty-state">今日の計画はまだありません。下の「追加」から予定を入れましょう。</div>';
  return;
 }
 listEl.innerHTML=visibleEntries.map(({t,i})=>{
  const meta=t[4]||{};
  const pageText=(meta.pageStart!=null&&meta.pageEnd!=null)?`P${meta.pageStart}\u3011${meta.pageEnd}`:'';
  return `<article class="manual-plan-item">
   <div class="manual-plan-item-main">
    <input type="time" class="mp-start" value="${t[0]||''}" data-mp-index="${i}">
    <input type="text" class="mp-title" value="${escapeHtml(t[1]||'')}" data-mp-index="${i}">
    <input type="number" class="mp-duration" min="5" step="5" value="${parseInt(t[2])||30}" data-mp-index="${i}">
   </div>
   <div class="manual-plan-item-sub">
    <input type="text" class="mp-pages" placeholder="\u30da\u30fc\u30b8\u7bc4\u56f2\uff08\u4efb\u610f\uff09" value="${pageText}" data-mp-index="${i}">
    <input type="text" class="mp-memo" placeholder="\u30e1\u30e2\uff08\u4efb\u610f\uff09" value="${escapeHtml(meta.memo||'')}" data-mp-index="${i}">
   </div>
   <div class="manual-plan-item-actions">
    <button type="button" class="mp-up-btn" data-mp-move="${i}" data-mp-dir="-1" title="\u4e0a\u3078">\u2191</button>
    <button type="button" class="mp-down-btn" data-mp-move="${i}" data-mp-dir="1" title="\u4e0b\u3078">\u2193</button>
    <button type="button" class="mp-remove-btn" data-mp-remove="${i}">\u8a08\u753b\u304b\u3089\u5916\u3059</button>
   </div>
  </article>`;
 }).join('');
 bindManualPlanListEvents();
}
function bindManualPlanListEvents(){
 document.querySelectorAll('[data-mp-move]').forEach(btn=>{
  btn.onclick=()=>{
   moveTodayPlanTask(Number(btn.dataset.mpMove),Number(btn.dataset.mpDir));
   renderManualPlanList();render();
  };
 });
 document.querySelectorAll('[data-mp-remove]').forEach(btn=>{
  btn.onclick=()=>{
   if(!confirm('\u3053\u306e\u4e88\u5b9a\u3092\u4eca\u65e5\u306e\u8a08\u753b\u304b\u3089\u5916\u3057\u307e\u3059\u304b\uff1f(\u8a18\u9332\u306f\u524a\u9664\u3055\u308c\u307e\u305b\u3093)'))return;
   archiveTodayPlanTask(Number(btn.dataset.mpRemove));
   renderManualPlanList();render();
  };
 });
 document.querySelectorAll('.mp-start,.mp-title,.mp-duration,.mp-pages,.mp-memo').forEach(input=>{
  input.onchange=()=>{
   const idx=Number(input.dataset.mpIndex);
   const patch={};
   if(input.classList.contains('mp-start'))patch.startTime=input.value;
   if(input.classList.contains('mp-title'))patch.title=input.value;
   if(input.classList.contains('mp-duration'))patch.durationMinutes=Number(input.value)||30;
   if(input.classList.contains('mp-memo'))patch.memo=input.value;
   if(input.classList.contains('mp-pages')){
    const m=input.value.match(/(\d+)\D+(\d+)/);
    if(m){patch.pageStart=Number(m[1]);patch.pageEnd=Number(m[2])}
   }
   updateTodayPlanTask(idx,patch);
   render();
  };
 });
}
// ============================================================
// 今日の入試ミッションを計画画面で必ず目に入るようにする（壱凰のみ）
// ・期限が今日の「入試ミッション：…」課題を、計画画面のタブ直下に
//   目立つ枠で表示する（自分で計画を作る／AIコーチの両タブで見える）。
// ・計画画面を開いた時点で、今日のミッションが今日の計画に入って
//   いなければ自動で追加する。ただし本人が「計画から外す」で外した
//   形跡（archived）がある場合は自動で戻さず、枠＋1タップ追加ボタン
//   の表示だけにする（本人の意思を上書きしない）。
// ・今日のミッションが無い日（1/1など）は枠自体を表示しない。
// ・完了済みの日は「完了 ✓」表示にする。
// ============================================================
function getTodayNyushiMission(){
 if(current!=='iori')return null;
 return ProgressEngine.getAll('iori').find(it=>it.title&&it.title.startsWith('入試ミッション：')&&(it.missionDate||it.deadline)===PLAN_DATE)||null;
}
function todayMissionPlanState(mission){
 const raw=getRawCustomTasks();
 const entry=raw.find(t=>t[3]===mission.id||t[1]===mission.title);
 if(!entry)return 'none';
 return (entry[4]&&entry[4].archived)?'archived':'in-plan';
}
function ensureTodayNyushiMissionInPlan(){
 const mission=getTodayNyushiMission();
 if(!mission||mission.done)return;
 if(todayMissionPlanState(mission)!=='none')return;
 addAssignmentToTodayPlan(mission.id,mission.title,'19:00',40,{});
}
// ------------------------------------------------------------
// どこスタを進めたらコイン加算（壱凰のみ・1日1回・+10コイン）
// ・その日のミッションに「どこスタ」が入っている日だけ、
//   計画画面のミッション枠に「どこスタを進めた ✓」ボタンを出す。
// ・二重加算防止は既存のコインclaim仕組みに合わせる:
//   stepup-coinclaims-iori の "YYYY-MM-DD:dokosuta"。
//   あわせてコイン履歴に今日の「どこスタ」加算が既にあれば
//   加算しない（端末間同期のタイミング差への二重の守り）。
// ・進めた日の記録は stepup-dokosuta-iori（日付文字列の配列、
//   朝活 stepup-morning-iori と同じ形式）に残す。
//   stepup- で始まるキーは全データ同期の対象なので、
//   端末をまたいでも記録とclaimが共有される。
// ------------------------------------------------------------
const DOKOSUTA_COIN_AMOUNT=10;
function dokosutaRecordedDates(){
 try{
  const v=JSON.parse(localStorage.getItem('stepup-dokosuta-iori')||'[]');
  return Array.isArray(v)?v.filter(d=>typeof d==='string'):[];
 }catch(e){return[]}
}
function dokosutaDoneToday(){
 if(dokosutaRecordedDates().includes(PLAN_DATE))return true;
 try{
  const claims=JSON.parse(localStorage.getItem('stepup-coinclaims-iori')||'{}')||{};
  if(claims[PLAN_DATE+':dokosuta'])return true;
 }catch(e){}
 return false;
}
function awardDokosutaCoin(){
 try{
  const coinKey='stepup-coins-iori';
  const claimKey='stepup-coinclaims-iori';
  let claims={};
  try{claims=JSON.parse(localStorage.getItem(claimKey)||'{}')||{};}catch(e){claims={};}
  const ck=PLAN_DATE+':dokosuta';
  let data={total:0,history:[]};
  try{const saved=JSON.parse(localStorage.getItem(coinKey)||'null');if(saved&&typeof saved.total==='number'&&Array.isArray(saved.history))data=saved;}catch(e){}
  const alreadyInHistory=data.history.some(h=>h&&h.date===PLAN_DATE&&h.source==='どこスタ');
  let awarded=0;
  if(!claims[ck]&&!alreadyInHistory){
   claims[ck]=1;
   localStorage.setItem(claimKey,JSON.stringify(claims));
   data.total+=DOKOSUTA_COIN_AMOUNT;
   data.history.push({date:PLAN_DATE,source:'どこスタ',amount:DOKOSUTA_COIN_AMOUNT});
   if(data.history.length>200)data.history=data.history.slice(data.history.length-200);
   localStorage.setItem(coinKey,JSON.stringify(data));
   awarded=DOKOSUTA_COIN_AMOUNT;
  }else if(!claims[ck]){
   // 履歴にはあるがclaimが無い場合（同期の順序差）はclaimだけ補う
   claims[ck]=1;
   localStorage.setItem(claimKey,JSON.stringify(claims));
  }
  const dates=dokosutaRecordedDates();
  if(!dates.includes(PLAN_DATE)){
   dates.push(PLAN_DATE);
   localStorage.setItem('stepup-dokosuta-iori',JSON.stringify(dates));
  }
  return awarded;
 }catch(e){
  console.error('どこスタのコイン付与に失敗しました',e);
  return 0;
 }
}
function dokosutaBannerHtml(mission){
 if(!mission.title||!mission.title.includes('どこスタ'))return'';
 if(dokosutaDoneToday()){
  return '<p style="margin:8px 0 0;color:#2e7d32;font-weight:bold">どこスタ記録済み ✓ 🪙 +'+DOKOSUTA_COIN_AMOUNT+'コイン</p>';
 }
 return '<button type="button" id="dokosutaDoneBtn" class="plan-edit-btn" style="margin-top:8px">どこスタを進めた ✓（🪙 +'+DOKOSUTA_COIN_AMOUNT+'コイン）</button>';
}
function renderTodayNyushiMissionBanner(){
 const tabs=document.querySelector('.planner-mode-tabs');
 if(!tabs)return;
 let banner=document.querySelector('#todayNyushiMissionBanner');
 const mission=getTodayNyushiMission();
 if(!mission){if(banner)banner.remove();return}
 if(!banner){
  banner=document.createElement('section');
  banner.id='todayNyushiMissionBanner';
  banner.className='utility-card';
  banner.style.cssText='border:2px solid #1a1a5e;background:#eef4ff;margin-bottom:14px';
  tabs.after(banner);
 }
 const state=todayMissionPlanState(mission);
 let statusHtml;
 if(mission.done)statusHtml='<p style="margin:6px 0 0;color:#2e7d32;font-weight:bold">完了 ✓ おつかれさま</p>';
 else if(state==='in-plan')statusHtml='<p style="margin:6px 0 0;color:#2e7d32;font-weight:bold">今日の計画に入っています。下の「今日の計画」で時刻を調整できます。</p>';
 else statusHtml='<button type="button" id="todayNyushiMissionAddBtn" class="plan-edit-btn" style="margin-top:8px">今日の計画に入れる</button>';
 banner.innerHTML=`<div class="card-title"><span>🎓</span><h2>今日の入試ミッション</h2></div><p style="margin:4px 0 0;font-weight:bold">${escapeHtml(mission.title)}</p>${statusHtml}${dokosutaBannerHtml(mission)}`;
 const addBtn=banner.querySelector('#todayNyushiMissionAddBtn');
 if(addBtn)addBtn.onclick=()=>{
  const startTime=document.querySelector('#manualPlanAssignmentStart')?.value||'19:00';
  // archived（外した形跡）がある場合は、その項目を復活させる
  const raw=getRawCustomTasks();
  const idx=raw.findIndex(t=>(t[3]===mission.id||t[1]===mission.title)&&(t[4]&&t[4].archived));
  if(idx>-1){raw[idx][4].archived=false;raw[idx][4].updatedAt=new Date().toISOString();saveRawCustomTasks(raw)}
  else addAssignmentToTodayPlan(mission.id,mission.title,startTime,40,{});
  renderManualPlanList();render();
 };
 const dokosutaBtn=banner.querySelector('#dokosutaDoneBtn');
 if(dokosutaBtn)dokosutaBtn.onclick=()=>{
  awardDokosutaCoin();
  renderTodayNyushiMissionBanner();
 };
}
function populateManualPlanAssignmentSelect(){
 const sel=document.querySelector('#manualPlanAssignmentSelect');
 if(!sel)return;
 const items=ProgressEngine.getAll(current).filter(it=>!it.done);
 const todayMission=getTodayNyushiMission();
 if(todayMission&&!todayMission.done){
  const mi=items.findIndex(it=>it.id===todayMission.id);
  if(mi>0){const [m]=items.splice(mi,1);items.unshift(m)}
 }
 sel.innerHTML=items.length
  ?items.map(it=>`<option value="${it.id}" data-title="${escapeHtml(it.title)}">${todayMission&&it.id===todayMission.id?'【今日の入試ミッション】':''}${escapeHtml(it.subject?it.subject+'\uff1a':'')}${escapeHtml(it.title)}</option>`).join('')
  :'<option value="">\u672a\u5b8c\u4e86\u306e\u8ab2\u984c\u304c\u3042\u308a\u307e\u305b\u3093</option>';
}
document.querySelector('#manualPlanAddAssignmentBtn')?.addEventListener('click',()=>{
 const sel=document.querySelector('#manualPlanAssignmentSelect');
 const assignmentId=sel.value;
 if(!assignmentId)return;
 const title=sel.selectedOptions[0]?.dataset.title||sel.selectedOptions[0]?.textContent||'\u8ab2\u984c';
 const startTime=document.querySelector('#manualPlanAssignmentStart').value||'19:00';
 const duration=Number(document.querySelector('#manualPlanAssignmentDuration').value)||30;
 const added=addAssignmentToTodayPlan(assignmentId,title,startTime,duration,{});
 if(added){renderManualPlanList();render()}
 else alert('\u3053\u306e\u8ab2\u984c\u306f\u4eca\u65e5\u306e\u8a08\u753b\u306b\u767b\u9332\u6e08\u307f\u3067\u3059');
});
document.querySelector('#manualPlanAddFreeBtn')?.addEventListener('click',()=>{
 const title=document.querySelector('#manualPlanFreeTitle').value.trim();
 if(!title)return;
 const startTime=document.querySelector('#manualPlanFreeStart').value||'19:00';
 const duration=Number(document.querySelector('#manualPlanFreeDuration').value)||30;
 addFreeTaskToTodayPlan(title,startTime,duration,{});
 document.querySelector('#manualPlanFreeTitle').value='';
 renderManualPlanList();render();
});
// Sprint 87: 生活・予定のワンタップテンプレート。既存の「自由な予定を追加」フォームへ値をセットするだけで、
// 保存経路(addFreeTaskToTodayPlan)自体は既存のまま。新しい保存形式は作らない。
document.querySelectorAll('.manual-plan-preset-btn').forEach(btn=>{
 btn.addEventListener('click',()=>{
  const titleInput=document.querySelector('#manualPlanFreeTitle');
  const startInput=document.querySelector('#manualPlanFreeStart');
  if(titleInput)titleInput.value=btn.dataset.presetTitle;
  if(startInput)startInput.focus();
 });
});

function escapeHtml(text){return String(text).replace(/[&<>\"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[ch]))}
function formatFocusTitle(text){
 const parts=String(text).trim().split(/\s+/).filter(Boolean);
 if(parts.length<2)return escapeHtml(text);
 return parts.map(part=>`<span class="focus-phrase">${escapeHtml(part)}</span>`).join('<span class="focus-space" aria-hidden="true"> </span>');
}
function render(){const d=data[current];mission.classList.toggle('sakuya-theme',current==='sakuya');personName.textContent=d.name;
 const heroYearEl=document.querySelector('#heroDateYear'),heroFullEl=document.querySelector('#heroDateFull');
 if(heroYearEl)heroYearEl.textContent=`${TODAY.getFullYear()}年`;
 if(heroFullEl)heroFullEl.textContent=`${TODAY.getMonth()+1}月${TODAY.getDate()}日（${['日','月','火','水','木','金','土'][TODAY.getDay()]}）`;
 if(current==='sakuya'){const focusInfo=sakuyaFocusDisplay();focusTitle.innerHTML=formatFocusTitle(dynamicFocusText(focusInfo.title));focusSub.textContent=focusInfo.sub;priorityTitle.textContent=focusInfo.priorityTitle;priorityText.textContent=focusInfo.priorityText;}else{focusTitle.innerHTML=formatFocusTitle(dynamicFocusText(d.focus));focusSub.textContent=d.sub;priorityTitle.textContent=d.priority;priorityText.textContent=d.priorityText;}renderMobileWelcome(d);renderCountdown();const goalsEl=document.querySelector('#goals');if(goalsEl)goalsEl.innerHTML=(current==='sakuya'?sakuyaDynamicGoals():d.goals).map(x=>`<li>${x}</li>`).join('');const saved=JSON.parse(localStorage.getItem(key())||'{}');const tasks=activeTasks();const linkedItems=ProgressEngine.getAll(current);const familyReactions=getFamilyReactions(current);scheduleList.innerHTML=tasks.map((t,i)=>{
if(t[5]){
 // Sprint 50: 固定予定は表示専用行。チェックボックスを持たせず、完了数・進捗率には含めない。
 return `<div class="task task--event"><time>${t[0]}</time><span><strong>${t[1]}</strong><small>${t[4]||'予定'}</small></span><span class="task-state">${t[2]}</span></div>`;
}
const cat=classifyScheduleCategory(t[1]);
const assignment=t[3]?linkedItems.find(x=>x.id===t[3]):null;const assignmentText=assignment?`課題：${assignment.done?'完了済み':assignment.status==='in-progress'?'進行中':'未着手'}${assignment.total!=null?`・${assignment.current}/${assignment.total}`:''}`:(saved.checks?.[i]?'完了 ✓':'タップで完了');const familyEntry=normalizeFamilyReactionEntry(familyReactions[taskReactionKey(t)]);const familyMeta=familyEntry?familyReactionMeta(familyEntry.reaction):null;const familyLikeBadge=familyEntry?`<span class="family-like-badge" title="おうちの人から">${familyMeta.emoji} ${escapeHtml(familyMeta.label)}${familyEntry.comment?'<br class=\"family-like-badge-break\">'+escapeHtml(familyEntry.comment):''}</span>`:'';return `<label class="task cat-${cat} ${saved.checks?.[i]?'done':''}"><input type="checkbox" data-i="${i}" data-assignment-id="${t[3]||''}" ${saved.checks?.[i]?'checked':''}><time class="cat-${cat}">${t[0]}</time><span><strong>${t[1]}</strong><small class="task-tag cat-${cat}">${SCHEDULE_CATEGORY_LABELS[cat]}</small></span><span class="task-state">${assignmentText}</span><span class="duration">${t[2]}</span>${familyLikeBadge}</label>`;
}).join('');stepMessage.textContent=saved.step||'今日の記録はまだありません。「今日の記録を保存する」を押すと、ここに表示されます。';bindChecks();update();setTimeout(()=>{try{startCheckSync()}catch(e){alert("同期開始エラー: "+(e.code||e.message))}},1500);renderPersonalCoach();renderHomeDeadlineCard();loadDailyReportCard();renderSakuyaTestRulesCard();renderDokosutaHistory();renderFinalsDoneToday();if(typeof renderHomeQuest==='function')renderHomeQuest()}
// Sprint 12-3/12-4: 今日の学習報告カード（提出物・課題データとは別のlocalStorageキーで管理）
function dailyReportKey(date){return `stepup_daily_report_${date}_${current}`}
// Sprint 43: さくや専用「課題テストのマイルール」カード。
// 教科別トラッカーは既存の課題進捗(ProgressEngine)とは別のlocalStorageキーで管理し、
// 既存データを一切変更しない。保存時は既存の「今日のStep Up」(saved.step)の仕組みをそのまま利用する。
function sakuyaTestRulesKey(){return 'stepup-sakuya-test-rules-v1'}
function getSakuyaTestRulesData(){
 try{return JSON.parse(localStorage.getItem(sakuyaTestRulesKey())||'{}')}catch(e){return{}}
}
function saveSakuyaTestRulesData(data){
 localStorage.setItem(sakuyaTestRulesKey(),JSON.stringify(data));
}
function renderSakuyaTestRulesCard(){
 const card=document.querySelector('#sakuyaTestRulesCard');
 if(!card)return;
 const isSakuya=current==='sakuya';
 card.classList.toggle('hidden',!isSakuya);
 if(!isSakuya)return;
 const data=getSakuyaTestRulesData();
 card.querySelectorAll('.sakuya-subject-row').forEach(row=>{
  const subject=row.dataset.subject;
  const entry=data[subject]||{};
  const pageInput=row.querySelector('.sakuya-subject-page');
  const scoreInput=row.querySelector('.sakuya-subject-score');
  const statusEl=row.querySelector('.sakuya-subject-status');
  if(pageInput&&entry.currentPage!=null&&document.activeElement!==pageInput)pageInput.value=entry.currentPage;
  if(scoreInput&&entry.testScore!=null&&document.activeElement!==scoreInput)scoreInput.value=entry.testScore;
  if(statusEl){
   statusEl.textContent=entry.status?(entry.status==='clear'?'達成 ◎':'やり直し'):'';
   statusEl.classList.toggle('is-clear',entry.status==='clear');
   statusEl.classList.toggle('is-retry',entry.status==='retry');
  }
  let retryNote=row.querySelector('.sakuya-subject-retry-note');
  if(entry.status==='retry'){
   if(!retryNote){
    retryNote=document.createElement('p');
    retryNote.className='sakuya-subject-retry-note';
    row.appendChild(retryNote);
   }
   retryNote.textContent='明日は同じページを復習し、次のページも進めよう';
  }else if(retryNote){
   retryNote.remove();
  }
 });
}
document.querySelector('#sakuyaTestRulesSave')?.addEventListener('click',()=>{
 if(current!=='sakuya')return;
 const card=document.querySelector('#sakuyaTestRulesCard');
 const data=getSakuyaTestRulesData();
 card.querySelectorAll('.sakuya-subject-row').forEach(row=>{
  const subject=row.dataset.subject;
  const hasMax=row.dataset.max!=null&&row.dataset.max!=='';
  const max=hasMax?Number(row.dataset.max):null;
  const pageInput=row.querySelector('.sakuya-subject-page');
  const scoreInput=row.querySelector('.sakuya-subject-score');
  const rawPage=pageInput.value.trim()===''?null:Math.max(0,Number(pageInput.value));
  const pageVal=(rawPage!=null&&max!=null)?Math.min(max,rawPage):rawPage;
  const scoreVal=scoreInput.value.trim()===''?null:Math.max(0,Math.min(10,Number(scoreInput.value)));
  data[subject]={
   currentPage:pageVal,
   testScore:scoreVal,
   status:scoreVal==null?null:(scoreVal>=8?'clear':'retry')
  };
 });
 saveSakuyaTestRulesData(data);
 renderSakuyaTestRulesCard();

 // 「今日のStep Up」へ保存(既存の仕組みをそのまま利用。既存データは壊さず、stepフィールドだけ更新)
 const saved=JSON.parse(localStorage.getItem(key())||'{}');
 saved.step='課題テストに向けて、自分で勉強方法とルールを決めることができた。';
 saved.growthTags=['自分で計画を立てた','考える力','自己管理'];
 localStorage.setItem(key(),JSON.stringify(saved));
 if(typeof stepMessage!=='undefined'&&stepMessage)stepMessage.textContent=saved.step;

 const statusEl=document.querySelector('#sakuyaTestRulesStatus');
 if(statusEl){
  statusEl.textContent='記録を保存しました';
  clearTimeout(window.sakuyaTestRulesStatusTimer);
  window.sakuyaTestRulesStatusTimer=setTimeout(()=>{if(statusEl.textContent==='記録を保存しました')statusEl.textContent=''},2500);
 }
});
// 期末テスト対策の完了記録（study/ トップページの「今日やった ✓」ボタンで記録される）。
// 保存先は stepup-finals-done-{childId}（{日付: [教科名]} 形式、stepup- キーなので同期対象）。
// 今日の計画の下への表示に加え、今日の達成率にも分子・分母として加算する（finalsRateParts）。
// チェック保存や課題への反映の仕組みには触れず、記録は日付キーで読み取るだけ。
function finalsDoneKey(childId){return `stepup-finals-done-${childId}`}
function getFinalsDoneToday(childId){
 try{
  const all=JSON.parse(localStorage.getItem(finalsDoneKey(childId))||'{}');
  const list=all?all[formatDateKey(TODAY)]:null;
  return Array.isArray(list)?list.filter(x=>typeof x==='string'&&x):[];
 }catch(e){return[]}
}
// 今日の達成率の統一式：分子＝計画タスクのチェック数＋期末対策の完了教科数／分母＝計画タスク数＋期末対策の教科総数。
// 教科総数は study/ トップページの「今日やった ✓」ボタンの数（iori=9教科、sakuya=6区分）。
// 想定外の教科名が記録されていた場合は、その distinct 数まで分母を広げる。
const FINALS_SUBJECT_TOTALS={iori:9,sakuya:6};
function finalsRateParts(childId){
 const distinct=new Set(getFinalsDoneToday(childId)).size;
 const base=FINALS_SUBJECT_TOTALS[childId]||0;
 return {done:distinct,total:Math.max(base,distinct)};
}
function ensureFinalsDoneStyles(){
 if(document.querySelector('#finalsDoneStyle'))return;
 const style=document.createElement('style');
 style.id='finalsDoneStyle';
 style.textContent='.finals-done-today{margin-top:14px;padding-top:12px;border-top:2px dashed rgba(127,127,127,.35)}'
  +'.finals-done-today h3{margin:0 0 8px;font-size:15px}'
  +'.finals-done-chips{display:flex;flex-wrap:wrap;gap:8px}'
  +'.finals-done-chip{display:inline-flex;align-items:center;padding:7px 14px;border-radius:999px;background:#e7f7ee;border:2px solid #2ea86a;color:#146c3c;font-weight:700;font-size:14px}';
 document.head.appendChild(style);
}
function renderFinalsDoneToday(){
 try{
  const list=getFinalsDoneToday(current);
  let box=document.querySelector('#finalsDoneToday');
  if(!list.length){if(box)box.remove();return}
  const anchor=document.querySelector('#scheduleReflectStatus')||document.querySelector('#scheduleList');
  if(!anchor)return;
  ensureFinalsDoneStyles();
  if(!box){
   box=document.createElement('div');
   box.id='finalsDoneToday';
   box.className='finals-done-today';
   anchor.insertAdjacentElement('afterend',box);
  }
  box.innerHTML=`<h3>📚 今日のテスト対策</h3><div class="finals-done-chips">${list.map(s=>`<span class="finals-done-chip">✓ 完了 ${escapeHtml(s)}</span>`).join('')}</div>`;
 }catch(e){/* 表示だけの機能のため、失敗しても既存の描画は止めない */}
}
// Sprint 44: さくや専用「今日の計画」の自動連動。
// children.jsの静的なfocus/subの代わりに、実際の課題進捗(ProgressEngine)から
// 「まだ終わっていない課題」を優先順で探し、完了した課題は自動的に計画から外れる。
// 壱凰には一切適用しない。
// 判定ロジックは1か所だけにまとめる：優先順位に沿った「未完了課題の並び」を返す共通関数。
// priorityTitleと#goalsは、この同じ関数の結果を使って表示する(重複ロジックを作らない)。
function sakuyaIncompleteQueue(){
 const priorityOrder=['sakuya-kanji-skill','sakuya-japanese'];
 const all=ProgressEngine.getAll('sakuya').filter(it=>!it.done);
 const ordered=[];
 priorityOrder.forEach(id=>{
  const item=all.find(it=>it.id===id);
  if(item)ordered.push(item);
 });
 const rest=all.filter(it=>!ordered.includes(it))
  .sort((a,b)=>(a.status==='not-started'?1:0)-(b.status==='not-started'?1:0)||(a.priority||9)-(b.priority||9));
 return [...ordered,...rest];
}
function getSakuyaNextFocusTask(){
 const queue=sakuyaIncompleteQueue();
 return queue.length?queue[0]:null;
}
function sakuyaDynamicGoals(){
 const queue=sakuyaIncompleteQueue();
 if(!queue.length)return['今日の課題はすべて完了しました。よく頑張りました。'];
 return queue.slice(0,4).map(it=>{
  const remain=(it.remaining&&it.remaining!=='なし')?`残り${it.remaining}`:(it.progress&&it.progress!=='未着手'?it.progress:'未着手');
  return `${it.title}（${remain}）`;
 });
}

function sakuyaFocusDisplay(){
 const task=getSakuyaNextFocusTask();
 if(!task){
  return {
   title:'今日の課題はすべて完了', sub:'よく頑張りました。次の目標をお家の人と確認しましょう。',
   priorityTitle:'今日の課題はすべて完了しました', priorityText:'新しい目標が決まったら、また一緒に計画を立てよう。'
  };
 }
 const remainText=(task.remaining&&task.remaining!=='なし')?`残り${task.remaining}`:(task.progress&&task.progress!=='未着手'?task.progress:'');
 return {
  title:task.title,
  sub:remainText?`${remainText}。今日はここを進めよう。`:'今日はここから進めよう。',
  priorityTitle:remainText?`${task.title}（${remainText}）を進める`:`${task.title}を進める`,
  priorityText:'できたら「今日のStep Up」に記録しよう。'
 };
}
// Sprint 48: ホーム画面上部の日付表示を、カレンダーと同じTODAY基準に統一する。
// children.js内に埋め込まれた固定の日付文字列(例：「7月21日」)を、動的な今日の日付に差し替える。
// 新機能・デザイン変更はせず、日付部分の文字列だけを差し替える。
function todayMonthDayLabel(){return `${TODAY.getMonth()+1}月${TODAY.getDate()}日`}
function dynamicFocusText(rawText){
 const stripped=String(rawText).replace(/^\d{1,2}月\d{1,2}日\s*/,'');
 return stripped?`${todayMonthDayLabel()} ${stripped}`:todayMonthDayLabel();
}
function loadDailyReportCard(){
 const doneEl=document.querySelector('#dailyReportDone');
 const stepUpEl=document.querySelector('#dailyReportStepUp');
 const statusEl=document.querySelector('#dailyReportStatus');
 if(!doneEl||!stepUpEl)return;
 const date=dateKey(new Date());
 let saved=null;
 try{saved=JSON.parse(localStorage.getItem(dailyReportKey(date))||'null')}catch(e){console.error('学習報告の読み込みに失敗しました',e)}
 doneEl.value=saved?.done||'';
 stepUpEl.value=saved?.stepUp||'';
 if(statusEl)statusEl.textContent='';
}
function autoStepUpFromChecklist(){
 const boxes=[...document.querySelectorAll('#scheduleList .task input[type="checkbox"]')];
 if(!boxes.length)return'';
 const checked=boxes.filter(b=>b.checked);
 if(!checked.length)return'';
 const titles=checked
  .map(b=>b.closest('.task')?.querySelector('strong')?.textContent.trim())
  .filter(Boolean);
 if(!titles.length)return'';
 let text=titles.join('・');
 if(checked.length===boxes.length)text+='。今日のミッションを全部達成！';
 return text;
}
function awardReflectionCoin(){
 try{
  var coinKey='stepup-coins-'+current;
  var claimKey='stepup-coinclaims-'+current;
  var today=dateKey(new Date());
  var claims={};
  try{claims=JSON.parse(localStorage.getItem(claimKey)||'{}')||{};}catch(e){claims={};}
  var ck=today+':reflection';
  if(claims[ck])return 0;
  claims[ck]=1;
  localStorage.setItem(claimKey,JSON.stringify(claims));
  var data={total:0,history:[]};
  try{var savedCoins=JSON.parse(localStorage.getItem(coinKey)||'null');if(savedCoins&&typeof savedCoins.total==='number'&&Array.isArray(savedCoins.history))data=savedCoins;}catch(e){}
  data.total+=10;
  data.history.push({date:today,source:'振り返り入力',amount:10});
  if(data.history.length>200)data.history=data.history.slice(data.history.length-200);
  localStorage.setItem(coinKey,JSON.stringify(data));
  return 10;
 }catch(e){
  console.error('コインの付与に失敗しました',e);
  return 0;
 }
}
function saveDailyReportCard(){
 const doneEl=document.querySelector('#dailyReportDone');
 const stepUpEl=document.querySelector('#dailyReportStepUp');
 const statusEl=document.querySelector('#dailyReportStatus');
 if(!doneEl||!stepUpEl)return;
 const done=doneEl.value.trim();
 const manualStepUp=stepUpEl.value.trim();
 const stepUp=manualStepUp||autoStepUpFromChecklist();
 if(!done&&!stepUp){
  if(statusEl)statusEl.textContent='記録する内容を1つ入力してください。';
  return;
 }
 const date=dateKey(new Date());
 try{
  localStorage.setItem(dailyReportKey(date),JSON.stringify({date,done,stepUp}));
  var coin=awardReflectionCoin();
  if(statusEl)statusEl.textContent=coin>0?'今日の記録を保存しました。🪙 +10コイン！':'今日の記録を保存しました。';
 }catch(e){
  console.error('学習報告の保存に失敗しました',e);
  if(statusEl)statusEl.textContent='保存に失敗しました。もう一度お試しください。';
 }
}
document.querySelector('#dailyReportSave')?.addEventListener('click',saveDailyReportCard);
function wireDailyReportMic(){
 const btn=document.querySelector('#dailyReportMic');
 const target=document.querySelector('#dailyReportDone');
 if(!btn||!target)return;
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){btn.disabled=true;btn.title='この端末では音声入力が使えません';return}
 const recognition=new SR();recognition.lang='ja-JP';recognition.interimResults=false;
 let listening=false;
 btn.onclick=()=>{if(listening)return;listening=true;btn.classList.add('listening');recognition.start()};
 recognition.onresult=(e)=>{const text=e.results[0][0].transcript;target.value=target.value?target.value+'\n'+text:text};
 recognition.onend=()=>{listening=false;btn.classList.remove('listening')};
 recognition.onerror=()=>{listening=false;btn.classList.remove('listening')};
}
wireDailyReportMic();
function renderHomeDeadlineCard(){
 const list=document.querySelector('#homeDeadlineList');
 if(!list)return;
 const near=getPendingDeadlineAssignments(current).filter(a=>['overdue','today','within3','within7'].includes(a.category)).slice(0,3);
 list.innerHTML=near.length
  ?near.map(a=>`<div class="home-deadline-row"><span class="home-deadline-title">${escapeHtml(a.title)}</span><span class="deadline-tag cat-${a.category}">${escapeHtml(a.label)}</span></div>`).join('')
  :'<div class="empty-state">今週、期限が近い提出物はありません</div>';
}
document.querySelector('#goToDeadlinePage')?.addEventListener('click',openAssignments);
function collapseSeriesForHomeCard(list){
 const physicsPrefix='家庭教師 物理';
 const physicsItems=list.filter(a=>a.name.startsWith(physicsPrefix));
 const others=list.filter(a=>!a.name.startsWith(physicsPrefix));
 if(!physicsItems.length)return others;
 const dayNumber=name=>Number((name.match(/Day(\d+)/)||[])[1])||0;
 const next=physicsItems.sort((a,b)=>dayNumber(a.name)-dayNumber(b.name))[0];
 return others.concat([next]);
}
function renderTodayAssignmentsCard(){
 const list=document.querySelector('#todayAssignmentsList');
 if(!list)return;
 const saved=JSON.parse(localStorage.getItem(key())||'{}');
 const homeChecks=saved.homeAssignmentChecks||{};
 const items=collapseSeriesForHomeCard(getAssignments().filter(a=>a.current<a.total)).sort((a,b)=>daysLeft(a.deadline)-daysLeft(b.deadline)).slice(0,3);
 list.innerHTML=items.length?items.map(a=>{
  const left=daysLeft(a.deadline),remain=Math.max(0,a.total-a.current),pct=Math.min(100,Math.round(a.current/a.total*100)),today=remain?dailyTarget(a):0;
  return `<article class="assignment-item ${left<=7?'urgent':''}"><div class="assignment-top"><div><small>${a.category}</small><h2>${a.name}</h2></div><b>あと ${left}日</b></div><div class="assignment-meta"><span>現在<strong>${a.current} / ${a.total}</strong></span><span>残り<strong>${remain}</strong></span><span>今日の目安<strong>${today}</strong></span></div><div class="assignment-progress"><i style="width:${pct}%"></i></div><label class="today-assignment-check"><input type="checkbox" data-home-assignment-id="${a.id}" ${homeChecks[a.id]?'checked':''}> 今日ここまで進めたらチェック（保存で課題へ反映）</label></article>`;
 }).join(''):'<div class="empty-state">今日取り組む課題はありません。</div>';
 document.querySelectorAll('[data-home-assignment-id]').forEach(cb=>{
  cb.onchange=()=>{
   const s=JSON.parse(localStorage.getItem(key())||'{}');
   s.homeAssignmentChecks=s.homeAssignmentChecks||{};
   s.homeAssignmentChecks[cb.dataset.homeAssignmentId]=cb.checked;
   localStorage.setItem(key(),JSON.stringify(s));
  };
 });
}
document.querySelector('#todayAssignmentsMore')?.addEventListener('click',()=>openAssignments());
function renderMobileWelcome(d){
 const hour=new Date().getHours();
 const greeting=hour<11?'おはよう！':hour<18?'こんにちは！':'こんばんは！';
 const messageText='今日も一歩ずつ進もう。';
 const greetingEl=document.querySelector('#welcomeGreeting');
 const nameChildEl=document.querySelector('#welcomeNameChild');
 const nameMessageEl=document.querySelector('#welcomeNameMessage');
 const targetEl=document.querySelector('#welcomeTarget');
 const dateEl=document.querySelector('#welcomeDate');
 if(dateEl)dateEl.textContent=`${TODAY.getFullYear()}年${TODAY.getMonth()+1}月${TODAY.getDate()}日（${['日','月','火','水','木','金','土'][TODAY.getDay()]}）`;
 if(greetingEl)greetingEl.textContent=greeting;
 if(nameChildEl)nameChildEl.textContent='';
 if(nameMessageEl)nameMessageEl.textContent=messageText;
 if(targetEl)targetEl.textContent=current==='sakuya'?sakuyaFocusDisplay().priorityTitle:d.priority;
}

function renderCountdown(){
 const events=testEvents[current]||[];
 countdownStrip.innerHTML=events.map(e=>{const target=new Date(e.date+'T00:00:00');const days=Math.max(0,Math.ceil((target-TODAY)/86400000));return `<article><small>${e.subject}</small><strong>${e.title}</strong><b>あと ${days}日</b><span>${target.getMonth()+1}/${target.getDate()}</span></article>`}).join('');
}
// Sprint 18: 当日の計画のチェックだけを、明示的なIDで課題進捗へ反映する。
// 自由記述や課題名の文字列検索は一切使わない。
function reflectTaskCheckToAssignment(assignmentId,checked,snapshotKey){
 if(!assignmentId)return{message:null,changed:false};
 const items=ProgressEngine.getAll(current);
 const item=items.find(x=>x.id===assignmentId);
 if(!item)return{message:'対応する課題が見つかりませんでした。',changed:false};
 const saved=JSON.parse(localStorage.getItem(key())||'{}');
 saved.assignmentSnapshots=saved.assignmentSnapshots||{};
 const isBinary=item.total==null;
 const key_=String(snapshotKey??assignmentId);
 if(checked){
  if(item.done)return{message:`${item.title}はすでに完了として反映済みです。`,changed:false};
  // チェックを外した時に正確に戻せるよう、チェック前の状態を保存しておく
  saved.assignmentSnapshots[key_]={id:assignmentId,current:item.current,total:item.total,status:item.status,done:item.done};
  localStorage.setItem(key(),JSON.stringify(saved));
  if(isBinary){
   ProgressEngine.updateItem(current,assignmentId,{status:'completed',done:true});
   return{message:`${item.title}を完了として反映しました`,changed:true};
  }
  const deadlineIso=toIsoDeadlineOrDefault(item.deadline);
  const remainDays=Math.max(1,daysLeft(deadlineIso));
  const increment=Math.max(1,Math.ceil((item.total-item.current)/remainDays));
  const after=Math.min(item.total,item.current+increment);
  const done=after>=item.total;
  ProgressEngine.updateItem(current,assignmentId,{current:after,status:done?'completed':'in-progress',done});
  return{message:done?`${item.title}を完了として反映しました`:`${item.title}を${after}/${item.total}まで反映しました`,changed:true};
 }
 // チェックを外した場合：直前のスナップショットがあれば、その値へ正確に戻す（実績を0にリセットしない）
 const snapshot=saved.assignmentSnapshots[key_];
 if(snapshot&&snapshot.id===assignmentId){
  ProgressEngine.updateItem(current,assignmentId,{current:snapshot.current,total:snapshot.total,status:snapshot.status,done:snapshot.done});
  delete saved.assignmentSnapshots[key_];
  localStorage.setItem(key(),JSON.stringify(saved));
  return{message:`${item.title}のチェックを外したため、今日の分を取り消しました`,changed:true};
 }
 return{message:'課題進捗への変更はありませんでした。',changed:false};
}
// Sprint 19: 「保存＝今日の記録を確定」。
// チェック(スケジュール・今日の学習カード)は記録として保持するだけで、
// ここで初めて、チェック済みのassignmentIdをまとめて課題へ反映する。
// 同じ内容で繰り返し保存しても、既に反映済みのIDはスキップするため二重更新しない。
function collectTodayCheckedAssignmentIds(){
 const saved=JSON.parse(localStorage.getItem(key())||'{}');
 const tasks=activeTasks();
 const checks=saved.checks||{};
 const homeChecks=saved.homeAssignmentChecks||{};
 const ids=new Set();
 tasks.forEach((t,i)=>{if(checks[i]&&t[3])ids.add(t[3])});
 Object.keys(homeChecks).forEach(id=>{if(homeChecks[id])ids.add(id)});
 return ids;
}
// Sprint 22: 課題名の取得処理をここ1か所だけに共通化する。
// AI VOICE COACH・TODAY'S STEP UP・保存通知・成長タブAIコーチは、
// すべてこの2つの関数を経由して課題名を取得する（推測・別ルートでの取得は行わない）。
function getTodayCheckedAssignmentItems(id=current){
 const checkedIds=collectTodayCheckedAssignmentIds();
 const allItems=ProgressEngine.getAll(id);
 return [...checkedIds].map(cid=>allItems.find(item=>item.id===cid)).filter(Boolean);
}
function getTodayCheckedAssignmentTitles(id=current){
 return getTodayCheckedAssignmentItems(id).map(item=>item.title).filter(Boolean);
}
function commitTodayCheckedAssignments(){
 const checkedIds=collectTodayCheckedAssignmentIds();
 let saved=JSON.parse(localStorage.getItem(key())||'{}');
 saved.reflectedAssignments=saved.reflectedAssignments||{};
 const toApply=[...checkedIds].filter(id=>!saved.reflectedAssignments[id]);
 const toRevert=Object.keys(saved.reflectedAssignments).filter(id=>saved.reflectedAssignments[id]&&!checkedIds.has(id));
 const messages=[];
 toApply.forEach(id=>{
  const result=reflectTaskCheckToAssignment(id,true,'commit-'+id);
  if(result&&result.message)messages.push(result.message);
  saved=JSON.parse(localStorage.getItem(key())||'{}');
  saved.reflectedAssignments=saved.reflectedAssignments||{};
  saved.reflectedAssignments[id]=true;
  localStorage.setItem(key(),JSON.stringify(saved));
 });
 toRevert.forEach(id=>{
  const result=reflectTaskCheckToAssignment(id,false,'commit-'+id);
  if(result&&result.message)messages.push(result.message);
  saved=JSON.parse(localStorage.getItem(key())||'{}');
  saved.reflectedAssignments=saved.reflectedAssignments||{};
  delete saved.reflectedAssignments[id];
  localStorage.setItem(key(),JSON.stringify(saved));
 });
 if(!messages.length)messages.push('課題進捗への変更はありませんでした。');
 return messages;
}
function showScheduleReflectStatus(result){
 const el=document.querySelector('#scheduleReflectStatus');
 if(!el)return;
 const message=result&&result.message?result.message:'課題進捗への変更はありませんでした。';
 el.textContent=message;
 clearTimeout(window.scheduleReflectStatusTimer);
 window.scheduleReflectStatusTimer=setTimeout(()=>{if(el.textContent===message)el.textContent=''},4000);
}
function bindChecks(){document.querySelectorAll('.task input').forEach(c=>c.onchange=()=>{const saved=JSON.parse(localStorage.getItem(key())||'{}');saved.checks=saved.checks||{};saved.checks[c.dataset.i]=c.checked;if(c.checked&&saved.activeTaskIndex===Number(c.dataset.i))saved.activeTaskIndex=null;localStorage.setItem(key(),JSON.stringify(saved));saveChecksToFirebase(saved);const task=c.closest('.task');task.classList.toggle('done',c.checked);const state=task.querySelector('.task-state');if(state)state.textContent=c.checked?(c.dataset.assignmentId?'記録済み（保存で課題へ反映）':'完了 ✓'):'タップで完了';update()})}
function stepSuggestion(done,total,tasks,checks){
 if(!done)return '今日の計画を確認し、最初のミッションに挑戦した。';
 if(done===total)return `予定していた${total}個のミッションを最後までやり切った。`;
 const last=[...tasks.keys()].reverse().find(i=>checks[i]);
 const title=last===undefined?'学習':tasks[last][1];
 return `${title}に取り組み、${done}個のミッションを進めた。`;
}
function updateMobileMission(tasks,checks,done){
 const next=tasks.findIndex((_,i)=>!checks[i]);
 const saved=JSON.parse(localStorage.getItem(key())||'{}');
 const activeIndex=Number.isInteger(saved.activeTaskIndex)?saved.activeTaskIndex:null;
 const isActive=next>=0&&activeIndex===next;
 const count=document.querySelector('#mobileMissionCount'),time=document.querySelector('#mobileMissionTime'),title=document.querySelector('#mobileMissionTitle'),duration=document.querySelector('#mobileMissionDuration'),button=document.querySelector('#completeCurrentMission'),label=document.querySelector('#mobileMissionLabel'),progress=document.querySelector('#mobileProgressBar'),remainingText=document.querySelector('#mobileRemainingText'),remainingList=document.querySelector('#mobileRemainingList'),tag=document.querySelector('#mobileMissionTag'),remainingBadge=document.querySelector('#mobileMissionRemaining');
 const fin=finalsRateParts(current),allDone=done+fin.done,allTotal=checks.length+fin.total; // 達成率は計画＋期末対策の統一式（update()と同じ数え方）
 const percentValue=allTotal?Math.round(allDone/allTotal*100):0;
 if(count)count.textContent=`${allDone} / ${allTotal} 完了`;
 if(progress)progress.style.width=percentValue+'%';
 if(remainingText)remainingText.textContent=(next<0&&allDone>=allTotal)?'今日のミッションはすべて完了！':`今日はあと${allTotal-allDone}個`;
 if(remainingList)remainingList.innerHTML=next<0?'':tasks.map((t,i)=>!checks[i]&&i!==next?`<span>${escapeHtml(t[1])}</span>`:'').join('');
 if(next<0){
  if(label)label.textContent='TODAY COMPLETE';if(time){time.textContent='DONE';time.className='cat-study';}if(title)title.textContent='今日の計画をすべて完了！';if(duration)duration.textContent='今日のStep Upを残して、しっかり休もう。';if(tag){tag.textContent='';tag.className='task-tag hidden';}if(remainingBadge)remainingBadge.classList.add('hidden');if(button){button.textContent='MISSION COMPLETE ✓';button.disabled=true;delete button.dataset.taskIndex;}
  return;
 }
 const nextTask=tasks[next];
 const cat=classifyScheduleCategory(nextTask[1]);
 if(label)label.textContent=isActive?'学習中':'今やること';
 if(time){time.textContent=nextTask[0];time.className='cat-'+cat;}
 if(title)title.textContent=nextTask[1];
 if(duration)duration.textContent=isActive?`予定時間 ${nextTask[2]}・集中して進めよう`:`予定時間 ${nextTask[2]}`;
 if(tag){tag.textContent=SCHEDULE_CATEGORY_LABELS[cat];tag.className='task-tag cat-'+cat;}
 // 残量：紐付く課題データがあれば「残りNページ/回」等を表示。無ければ非表示。
 if(remainingBadge){
  const linked=nextTask[3]?ProgressEngine.getAll(current).find(x=>x.id===nextTask[3]):null;
  const remainLabel=linked&&linked.remaining&&linked.remaining!=='なし'?`残り${linked.remaining}`:'';
  if(remainLabel){remainingBadge.textContent=remainLabel;remainingBadge.classList.remove('hidden');}
  else{remainingBadge.textContent='';remainingBadge.classList.add('hidden');}
 }
 if(button){button.textContent=isActive?'完了する ✓':'開始する';button.disabled=false;button.dataset.taskIndex=String(next);button.dataset.action=isActive?'complete':'start';}
}
function update(){const cs=[...document.querySelectorAll('.task input')],planDone=cs.filter(x=>x.checked).length;const fin=finalsRateParts(current),done=planDone+fin.done,total=cs.length+fin.total,p=total?Math.round(done/total*100):0;percent.textContent=p+'%';const doneCountEl=document.querySelector('#doneCount'),totalCountEl=document.querySelector('#totalCount'),barEl=document.querySelector('#bar');if(doneCountEl)doneCountEl.textContent=done;if(totalCountEl)totalCountEl.textContent=total;if(barEl)barEl.style.width=p+'%';const tasks=activeTasks(),checks=cs.map(x=>x.checked);updateMobileMission(tasks,checks,planDone);renderPersonalCoach();}

function showMissionCelebration(taskTitle,allDone){
 const box=document.querySelector('#missionCelebration'),title=document.querySelector('#celebrationTitle'),text=document.querySelector('#celebrationText');
 if(!box)return;
 if(title)title.textContent=allDone?'今日の計画、完了！':'よく頑張った！';
 if(text)text.textContent=allDone?'最後までやり切ったことが、今日のStep Upです。':`${taskTitle}を完了しました。`;
 box.classList.add('show');box.setAttribute('aria-hidden','false');
 clearTimeout(window.stepupCelebrationTimer);
 window.stepupCelebrationTimer=setTimeout(()=>{box.classList.remove('show');box.setAttribute('aria-hidden','true');if(allDone)document.querySelector('.step-card')?.scrollIntoView({behavior:'smooth',block:'start'});},2200);
}
const completeCurrentMission=document.querySelector('#completeCurrentMission');
if(completeCurrentMission)completeCurrentMission.onclick=()=>{
 const index=Number(completeCurrentMission.dataset.taskIndex);if(!Number.isInteger(index))return;
 const saved=JSON.parse(localStorage.getItem(key())||'{}');
 if(completeCurrentMission.dataset.action==='start'){saved.activeTaskIndex=index;localStorage.setItem(key(),JSON.stringify(saved));update();return;}
 const checkbox=document.querySelector(`.task input[data-i="${index}"]`);if(!checkbox)return;
 const taskTitle=activeTasks()[index]?.[1]||'ミッション';
 checkbox.checked=true;
 saved.activeTaskIndex=null;localStorage.setItem(key(),JSON.stringify(saved));
 checkbox.dispatchEvent(new Event('change'));
 const allDone=[...document.querySelectorAll('.task input')].every(x=>x.checked);
 showMissionCelebration(taskTitle,allDone);
};


// Sprint 25: Champion Edition テーマ（既存のthemeToggleボタンを流用し、全画面・永続化に拡張）
const THEME_STORAGE_KEY='stepup-theme';
function applyTheme(themeName){
 document.documentElement.classList.toggle('theme-champion-black',themeName==='black');
}
function initTheme(){
 let saved='white';
 try{saved=localStorage.getItem(THEME_STORAGE_KEY)||'white'}catch(e){}
 applyTheme(saved);
}
initTheme();
// Sprint 26: Heroエリアへ「Step Up / CHAMPION EDITION」ブランド表示を一度だけ挿入する。
// 既存の動的なTODAY'S FOCUS(進捗リング・フォーカスタイトル)は一切変更しない。
(function insertChampionHeroBrand(){
 const hero=document.querySelector('.focus-hero');
 const textBlock=hero?.querySelector(':scope>div:first-child');
 if(!textBlock||textBlock.querySelector('.champion-hero-brand'))return;
 textBlock.insertAdjacentHTML('afterbegin','<div class="champion-hero-brand" aria-hidden="true"><span class="champion-emblem lg" aria-hidden="true"></span><span class="champion-hero-brand-text"><span class="champion-hero-brand-main">Step Up</span><span class="champion-hero-brand-edition">CHAMPION EDITION</span><span class="champion-hero-brand-sub">今日も勝利への一歩。</span></span></div>');
})();
// Sprint 39: 重要な見出しにだけ「エンブレムライン」(線+ダイヤ+エンブレム+ダイヤ+線)を一度だけ配置する(表示のみ)。
function championEmblemLineHTML(){
 return '<div class="champion-emblem-line" aria-hidden="true"><span class="champion-emblem-line__line"></span><span class="champion-emblem-line__diamond"></span><span class="champion-emblem champion-emblem-line__badge" aria-hidden="true"></span><span class="champion-emblem-line__diamond"></span><span class="champion-emblem-line__line"></span></div>';
}
(function insertChampionPageEmblems(){
 document.querySelectorAll('.utility-hero h1,.calendar-hero h1').forEach(h1=>{
  if(h1.parentElement.querySelector('.champion-emblem-line'))return;
  h1.insertAdjacentHTML('beforebegin',championEmblemLineHTML());
 });
 const stepHeading=document.querySelector('.step-card small');
 if(stepHeading&&!stepHeading.parentElement.querySelector('.champion-emblem-line')){
  stepHeading.insertAdjacentHTML('beforebegin',championEmblemLineHTML());
 }
 const voiceHeading=document.querySelector('#voiceCoach .voice-heading');
 if(voiceHeading&&!voiceHeading.querySelector('.champion-emblem-line')){
  voiceHeading.insertAdjacentHTML('afterbegin',championEmblemLineHTML());
 }
 const restHeading=document.querySelector('.rest-card small')||document.querySelector('.rest-card .card-title');
 if(restHeading&&!restHeading.parentElement.querySelector('.champion-emblem-line')){
  restHeading.insertAdjacentHTML('beforebegin',championEmblemLineHTML());
 }
})();
themeToggle.onclick=()=>{
 const isBlack=document.documentElement.classList.contains('theme-champion-black');
 const next=isBlack?'white':'black';
 applyTheme(next);
 try{localStorage.setItem(THEME_STORAGE_KEY,next)}catch(e){console.error('テーマの保存に失敗しました',e)}
};

function getCoachMessage(id){
 const saved=JSON.parse(localStorage.getItem('stepup-v4-'+PLAN_DATE+'-'+id)||'{}');
 const tasks=saved.customTasks||data[id].tasks;
 const checks=saved.checks||{};
 const doneIndexes=tasks.map((_,i)=>i).filter(i=>checks[i]);
 const nextIndex=tasks.findIndex((_,i)=>!checks[i]);
 const done=doneIndexes.length,total=tasks.length,rate=total?Math.round(done/total*100):0;
 const lastDone=doneIndexes.length?tasks[doneIndexes[doneIndexes.length-1]][1]:'';
 const nextTask=nextIndex>=0?tasks[nextIndex][1]:'';
 const profile=id==='iori'?{
  name:'壱凰',strength:'ゴールを決めると、最後までやり切ろうとする力',strategy:'英語や暗記は、最初に「分からない所」を3つだけ見つけてから取り組むと、集中しやすくなるよ。',fallback:'まず数学か英語を20分。終わったらチェックを付けよう。'
 }:{
  name:'朔埜',strength:'一つずつ順番に進め、文章や課題を形にする力',strategy:'算数や理科は、長く続けるより「10分＋丸付け」を1セットにすると、苦手を見つけやすいよ。',fallback:'最初の10分だけ始めよう。始められたことが今日の一歩。'
 };
 let good;
 const checkedTitles=getTodayCheckedAssignmentTitles(id);
 if(rate===100)good=`今日の${total}個のミッションを最後までやり切れたね。${profile.strength}がしっかり出ています。`;
 else if(checkedTitles.length)good=`${checkedTitles.join('・')}に取り組めたね。${done}個を完了できたことが、今日の確かなStep Upです。`;
 else if(done>0)good=`${lastDone}まで進められたね。${done}個を完了できたことが、今日の確かなStep Upです。`;
 else good=`今日の目標を確認できたことが最初の一歩。${profile.strength}を生かして、一つだけ始めよう。`;
 const completedAssignments=ProgressEngine.getAll(id).filter(a=>a.done).length;
 if(completedAssignments)good+=` 課題も${completedAssignments}件終わらせられているね。`;
 const next=nextTask?`${nextTask}を、まず20分だけ進めよう。終わったら休憩して、できた所にチェックを付けよう。`: '今日の計画は完了です。今日できたことを一つ書いて、睡眠と休養を優先しよう。';
 return {name:profile.name,good,strategy:profile.strategy,next:nextTask?next:profile.fallback,rate,done,total};
}
function renderPersonalCoach(){
 const message=getCoachMessage(current);
 const name=document.querySelector('#coachChildName'),good=document.querySelector('#coachGood'),strategy=document.querySelector('#coachStrategy'),next=document.querySelector('#coachNext');
 if(name)name.textContent=message.name+'専用';
 if(good)good.textContent=message.good;
 if(strategy)strategy.textContent=message.strategy;
 if(next)next.textContent=message.next;
}
function childSummary(id){
 const saved=JSON.parse(localStorage.getItem('stepup-v4-'+PLAN_DATE+'-'+id)||'{}');
 const tasks=activeTasks(id).filter(t=>!t[5]); // イベント(固定予定)は達成率の分母に含めない(子ども側update()と同じ基準)
 const checks=saved.checks||{};
 const fin=finalsRateParts(id); // 期末対策の完了も達成率に加算する(子ども側update()と同じ統一式)
 const total=tasks.length+fin.total;
 const done=tasks.filter((t,i)=>checks[i]).length+fin.done;
 const rate=total?Math.round(done/total*100):0;
 const mins=tasks.reduce((sum,t,i)=>sum+(checks[i]?parseInt(t[2])||0:0),0);
 return {done,total,rate,mins,step:saved.step||'まだ記録なし'};
}
// 家族ビュー用：教材ページ（study/）での学習記録を日付で集計して表示する（表示のみ。既存の保存データ・達成率計算には一切触れない）。
// 各キーの形式は教材ページ側の実装に合わせる：
//  朝活 stepup-morning-{childId}=日付文字列の配列／期末対策 stepup-finals-done-{childId}={日付:[教科名]}
//  夜テスト stepup-nighttest-{childId}={date,score}の配列／コイン stepup-coins-{childId}={total,history:[{date,source,amount}]}
//  振り返り stepup_daily_report_{日付}_{childId}（内容を入力して保存したときだけキーが作られる）
function studyLogDateKey(offsetDays){
 const d=new Date(TODAY);d.setDate(d.getDate()+offsetDays);return formatDateKey(d);
}
function collectStudyLog(childId,dateStr){
 const items=[];
 try{
  const morning=JSON.parse(localStorage.getItem(`stepup-morning-${childId}`)||'[]');
  if(Array.isArray(morning)&&morning.includes(dateStr))items.push('朝活 ✓');
 }catch(e){}
 try{
  const dokosuta=JSON.parse(localStorage.getItem(`stepup-dokosuta-${childId}`)||'[]');
  if(Array.isArray(dokosuta)&&dokosuta.includes(dateStr))items.push('どこスタ ✓');
 }catch(e){}
 try{
  const finals=JSON.parse(localStorage.getItem(finalsDoneKey(childId))||'{}');
  const list=finals?finals[dateStr]:null;
  if(Array.isArray(list)&&list.length){const subjects=list.filter(s=>typeof s==='string'&&s);if(subjects.length)items.push('期末対策：'+subjects.join('・'))}
 }catch(e){}
 try{
  const nt=JSON.parse(localStorage.getItem(`stepup-nighttest-${childId}`)||'[]');
  if(Array.isArray(nt)){
   const todays=nt.filter(e=>e&&e.date===dateStr&&typeof e.score==='number');
   if(todays.length)items.push(`夜テスト ${todays[todays.length-1].score}点`);
  }
 }catch(e){}
 try{
  const coins=JSON.parse(localStorage.getItem(`stepup-coins-${childId}`)||'null');
  if(coins&&Array.isArray(coins.history)){
   const sum=coins.history.filter(h=>h&&h.date===dateStr&&typeof h.amount==='number').reduce((s,h)=>s+h.amount,0);
   if(sum>0)items.push(`+${sum}コイン`);
  }
 }catch(e){}
 try{
  const rep=JSON.parse(localStorage.getItem(`stepup_daily_report_${dateStr}_${childId}`)||'null');
  if(rep&&(rep.done||rep.stepUp))items.push('振り返り ✓');
 }catch(e){}
 return items;
}
function ensureFamilyStudyLogStyles(){
 if(document.querySelector('#familyStudyLogStyle'))return;
 const style=document.createElement('style');
 style.id='familyStudyLogStyle';
 style.textContent='.family-study-log{margin-top:10px;padding-top:8px;border-top:1px dashed rgba(127,127,127,.45);text-align:left}'
  +'.family-study-log h4{margin:0 0 3px;font-size:12px;letter-spacing:.05em;opacity:.7}'
  +'.family-study-log p{margin:0;font-size:13px;line-height:1.55}';
 document.head.appendChild(style);
}
function studyLogHtml(childId,offsetDays,label){
 const items=collectStudyLog(childId,studyLogDateKey(offsetDays));
 const body=items.length?items.map(s=>escapeHtml(s)).join(' ・ '):'記録なし';
 return `<div class="family-study-log"><h4>${label}</h4><p>${body}</p></div>`;
}
function renderFamily(){
 const a=childSummary('iori'),b=childSummary('sakuya'),allDone=a.done+b.done,allTotal=a.total+b.total,rate=Math.round(allDone/allTotal*100),mins=a.mins+b.mins;
 familyStats.innerHTML=`<div><b>${rate}%</b><span>今日の達成率</span></div><div><b>${Math.floor(mins/60)}h ${mins%60}m</b><span>完了した学習時間</span></div><div><b>${allTotal-allDone}</b><span>残りミッション</span></div>`;
 try{ensureFamilyStudyLogStyles()}catch(e){}
 childOverview.innerHTML=[['壱凰','IORI','iori',a,'#d70725'],['朔埜','SAKUYA','sakuya',b,'#146aff']].map(([name,en,key,x,color])=>`<article style="--child:${color}" data-child-open="${key}" role="button" tabindex="0" aria-label="${name}の個人ページを見る"><small>${en}</small><h2>${name}</h2><div class="child-rate"><b>${x.rate}%</b><span>${x.done}/${x.total} COMPLETE</span></div><div class="child-bar"><i style="width:${x.rate}%"></i></div><p>${x.step}</p>${studyLogHtml(key,0,'今日の勉強記録')}${studyLogHtml(key,-1,'昨日の勉強記録')}</article>`).join('');
 childOverview.querySelectorAll('[data-child-open]').forEach(card=>{const open=()=>{current=card.dataset.childOpen;render();show(mission)};card.onclick=open;card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}}});
 renderFamilyTodayActivity();
 renderFamilyDeadlineAlert();
 renderFamilyStepUp();
 if(typeof renderFamilySos==='function')renderFamilySos();
}
// Sprint 85: 提出期限アラート(閲覧専用)。既存のgetPendingDeadlineAssignments()をそのまま利用する。
function renderFamilyDeadlineAlert(){
 const el=document.querySelector('#familyDeadlineAlert');
 if(!el)return;
 const rows=['iori','sakuya'].flatMap(childId=>{
  const name=childId==='iori'?'壱凰':'朔埜';
  return getPendingDeadlineAssignments(childId)
   .filter(a=>['overdue','today','within3'].includes(a.category))
   .map(a=>({...a,name}));
 });
 el.innerHTML=rows.length
  ?rows.map(a=>`<div class="family-activity-row"><b>[${a.name}] ${escapeHtml(a.title)}</b><span class="deadline-tag cat-${a.category}">${escapeHtml(a.label)}</span></div>`).join('')
  :'<p class="family-activity-empty">期限が近い提出物はありません。</p>';
}
// 今日のStep Up：子どもごとに1件、既存のchildSummary().stepをそのまま利用する。
function renderFamilyStepUp(){
 const el=document.querySelector('#familyStepUp');
 if(!el)return;
 const a=childSummary('iori'),b=childSummary('sakuya');
 el.innerHTML=`<div class="family-activity-row"><b>壱凰</b><span>${escapeHtml(a.step)}</span></div><div class="family-activity-row"><b>朔埜</b><span>${escapeHtml(b.step)}</span></div>`;
}
// Sprint 66: 保護者ページ(閲覧専用)。子どもごとに「今日追加された課題」「今日の計画」を表示する。
// 編集・上書きの手段は一切設けない。
function renderFamilyTodayActivity(){
 const el=document.querySelector('#familyTodayActivity');
 if(!el)return;
 const todayStr=dateKey(TODAY);
 el.innerHTML=['iori','sakuya'].map(childId=>{
  const name=childId==='iori'?'壱凰':'朔埜';
  const customs=getCustomAssignments(childId).filter(c=>(c.createdAt||'').slice(0,10)===todayStr);
  const savedPlan=JSON.parse(localStorage.getItem(`stepup-v4-${todayStr}-${childId}`)||'{}');
  const savedChecks=savedPlan.checks||{};
  const reactions=getFamilyReactions(childId);
  // Sprint 85: 子ども側の詳細スケジュールと完全に同じ基準(activeTasks)で今日の計画を表示する。
  // これにより、子ども側でチェックしたタスク＝ここで完了表示されるタスク、が一致する。
  const allTasks=activeTasks(childId);
  const activePlan=allTasks.map((t,i)=>({t,i})).filter(({t})=>!t[5]); // イベント行を除外しつつ、元の配列インデックスを保持する
  // アーカイブ履歴(表示からは外れているが記録は残っている項目)は生のcustomTasksから別途取得する
  const rawTasks=(savedPlan.customTasks||[]).map(t=>t.length>=5?t:[t[0],t[1],t[2],t[3]||null,{}]);
  const archivedPlan=rawTasks.filter(t=>t[4]&&t[4].archived);

  const addedHtml=customs.length
   ?customs.map(c=>`<div class="family-activity-row"><b>${escapeHtml(c.title)}</b><span>${escapeHtml(c.subject||'')}${c.material?'／教材：'+escapeHtml(c.material):''}</span><small>追加：${c.createdAt?new Date(c.createdAt).toLocaleString('ja-JP'):'—'}</small></div>`).join('')
   :'<p class="family-activity-empty">今日追加された課題はありません。</p>';

  const planHtml=activePlan.length
   ?activePlan.map(({t,i})=>{
     const meta=t[6]||{};
     const pageText=(meta.pageStart!=null&&meta.pageEnd!=null)?`P${meta.pageStart}〜${meta.pageEnd}`:(meta.problemRange||'');
     const isDone=!!savedChecks[i];
     const rKey=taskReactionKey(t);
     const current=normalizeFamilyReactionEntry(reactions[rKey]);
     const meta2=familyReactionMeta(current?.reaction);
     // 完了・未完了を問わず応援できる(頑張っている途中にもエールを送れるように)。
     // パネル・保存先(stepup-family-reactions-…)・子ども側への届き方は完了時と共通。
     const cheerBtn=`<button type="button" class="family-cheer-toggle-btn ${current?'has-reaction':''}" data-cheer-toggle="fam-cheer-${childId}-${i}">${current?meta2.emoji+' '+meta2.label+'を送信済み':'応援する'}</button>`;
     const cheerPanel=`<div id="fam-cheer-${childId}-${i}" class="family-cheer-panel hidden">
      <div class="family-cheer-reactions">${FAMILY_REACTION_TYPES.map(r=>`<button type="button" class="family-cheer-reaction-btn ${current&&current.reaction===r.id?'is-selected':''}" data-cheer-reaction="${r.id}">${r.emoji}<small>${r.label}</small></button>`).join('')}</div>
      <div class="family-cheer-comments">${familyCommentPresetsFor(isDone).map(c=>`<button type="button" class="family-cheer-comment-btn ${current&&current.comment===c?'is-selected':''}" data-cheer-comment="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('')}</div>
      <input type="text" class="family-cheer-free-comment" maxlength="50" placeholder="自由コメント（任意・50文字まで）" value="${escapeHtml(current&&!FAMILY_COMMENT_PRESETS.includes(current.comment)?current.comment||'':'')}">
      <div class="family-cheer-actions">
       <button type="button" class="family-cheer-send-btn" data-cheer-send="${childId}" data-cheer-key="${escapeHtml(rKey)}" data-cheer-panel="fam-cheer-${childId}-${i}">送信</button>
       ${current?`<button type="button" class="family-cheer-remove-btn" data-cheer-remove="${childId}" data-cheer-key="${escapeHtml(rKey)}">取り消す</button>`:''}
      </div>
     </div>`;
     return `<div class="family-activity-row"><b>${t[0]||'--:--'} ${escapeHtml(t[1])}</b><span>${escapeHtml(t[2]||'')}${pageText?'／'+escapeHtml(pageText):''}</span><small>完了：${isDone?'済み':'未'}${meta.updatedAt?'／更新：'+new Date(meta.updatedAt).toLocaleString('ja-JP'):''}</small>${cheerBtn}${cheerPanel}</div>`;
    }).join('')
   :'<p class="family-activity-empty">今日の計画はまだありません。</p>';

  const archivedHtml=archivedPlan.length
   ?`<details class="family-activity-archived"><summary>計画から外した項目の履歴（${archivedPlan.length}件）</summary>${archivedPlan.map(t=>`<div class="family-activity-row is-archived"><b>${t[0]||'--:--'} ${escapeHtml(t[1])}</b><small>外した日時：${t[4]?.updatedAt?new Date(t[4].updatedAt).toLocaleString('ja-JP'):'—'}</small></div>`).join('')}</details>`
   :'';

  return `<div class="family-activity-child">
    <h3>${name}</h3>
    <div class="family-activity-section"><small>今日追加された課題</small>${addedHtml}</div>
    <div class="family-activity-section"><small>今日の計画</small>${planHtml}</div>
    ${archivedHtml}
   </div>`;
 }).join('');
 // 「応援する」ボタン：パネルの開閉のみ(保存はしない)
 el.querySelectorAll('[data-cheer-toggle]').forEach(btn=>{
  btn.onclick=()=>{
   const panel=document.querySelector(`#${CSS.escape(btn.dataset.cheerToggle)}`);
   panel?.classList.toggle('hidden');
  };
 });
 // パネル内：リアクション選択(見た目の選択状態のみ切替、保存は「送信」時)
 el.querySelectorAll('[data-cheer-reaction]').forEach(btn=>{
  btn.onclick=()=>{
   btn.closest('.family-cheer-reactions')?.querySelectorAll('.family-cheer-reaction-btn').forEach(b=>b.classList.remove('is-selected'));
   btn.classList.add('is-selected');
  };
 });
 // パネル内：定型コメント選択(選ぶと自由コメント欄へ反映、他の定型ボタンの選択は解除)
 el.querySelectorAll('[data-cheer-comment]').forEach(btn=>{
  btn.onclick=()=>{
   btn.closest('.family-cheer-comments')?.querySelectorAll('.family-cheer-comment-btn').forEach(b=>b.classList.remove('is-selected'));
   btn.classList.add('is-selected');
   const freeInput=btn.closest('.family-cheer-panel')?.querySelector('.family-cheer-free-comment');
   if(freeInput)freeInput.value=btn.dataset.cheerComment;
  };
 });
 // 送信：選択中のリアクション(未選択なら👍)＋コメントを保存する
 el.querySelectorAll('[data-cheer-send]').forEach(btn=>{
  btn.onclick=()=>{
   const panel=document.querySelector(`#${CSS.escape(btn.dataset.cheerPanel)}`);
   const selectedReactionBtn=panel?.querySelector('.family-cheer-reaction-btn.is-selected');
   const reactionId=selectedReactionBtn?selectedReactionBtn.dataset.cheerReaction:'like';
   const comment=panel?.querySelector('.family-cheer-free-comment')?.value.trim()||'';
   setFamilyReaction(btn.dataset.cheerSend,btn.dataset.cheerKey,reactionId,comment);
   renderFamilyTodayActivity();
   if(document.querySelector('#mission')?.classList.contains('active'))render();
  };
 });
 // 取り消し：リアクションを削除する
 el.querySelectorAll('[data-cheer-remove]').forEach(btn=>{
  btn.onclick=()=>{
   removeFamilyReaction(btn.dataset.cheerRemove,btn.dataset.cheerKey);
   renderFamilyTodayActivity();
   if(document.querySelector('#mission')?.classList.contains('active'))render();
  };
 });
}

// Calendar navigation and rendering
const calendarScreen=document.querySelector('#calendar');
const calendarGrid=document.querySelector('#calendarGrid');
const monthTitle=document.querySelector('#monthTitle');
const agendaTitle=document.querySelector('#agendaTitle');
const agendaList=document.querySelector('#agendaList');
const calendarPerson=document.querySelector('#calendarPerson');
let calendarDate=new Date(TODAY.getFullYear(),TODAY.getMonth(),1);
let selectedDate=new Date(TODAY);
// Sprint 47: 固定日付のダミー予定(calendarEvents)は廃止。
// 日付・子どもごとに保存された実際の予定(customTasks)、
// 「今日」でまだ保存されていなければ既定のスケジュールを表示する。
function dateKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}

// Sprint 50: 固定予定(部活・外出・オンライン家庭教師など)の保存構造。
// 学習予定(customTasks)とは完全に別のキーで管理し、既存データと競合しない。
const EVENT_CATEGORY_LABELS={club:'部活',outing:'外出',tutor:'オンライン家庭教師',school:'学校',hospital:'通院',family:'家族の予定',commute:'移動',meal:'食事',rest:'休憩',other:'その他'};
function eventsKey(dateStr,childId){return `stepup-events-${dateStr}-${childId}`}
// ============================================================
// どこスタ連携（手動記録）
// 既存データ・機能とは完全に別のキーで管理し、既存処理は一切変更しない。
// ============================================================
const DOKOSUTA_URL='https://d-study-home.i-cube-core.com/';
function dokosutaKey(childId){return `stepup-dokosuta-log-${childId}`}
function getDokosutaLog(childId){try{const v=JSON.parse(localStorage.getItem(dokosutaKey(childId))||'[]');return Array.isArray(v)?v:[]}catch(e){return[]}}
function saveDokosutaLog(childId,list){localStorage.setItem(dokosutaKey(childId),JSON.stringify(list))}

// 復習候補の時間を、間違い数・分からない内容・復習希望から算出する(最も長い時間を採用)
function dokosutaReviewMinutes(entry){
 let m=0;
 const mistakes=Number(entry.mistakes||0);
 if(mistakes>=6)m=Math.max(m,20);
 else if(mistakes>=3)m=Math.max(m,15);
 else if(mistakes>=1)m=Math.max(m,10);
 if(entry.unclear&&String(entry.unclear).trim())m=Math.max(m,15);
 if(entry.reviewAgain)m=Math.max(m,15);
 return m;
}
// 翌日の復習候補として扱うべき記録かどうかの判定(1か所にまとめる)
function isDokosutaReviewCandidate(entry){
 if(entry.reviewed)return false;
 const mistakes=Number(entry.mistakes||0);
 return mistakes>=1 || !!(entry.unclear&&String(entry.unclear).trim()) || !!entry.reviewAgain;
}
function getDokosutaReviewCandidates(childId){
 return getDokosutaLog(childId).filter(isDokosutaReviewCandidate);
}

function getEventsRaw(dateStr,childId){try{const v=JSON.parse(localStorage.getItem(eventsKey(dateStr,childId))||'[]');return Array.isArray(v)?v:[]}catch(e){return[]}}
function saveEventsRaw(dateStr,childId,list){localStorage.setItem(eventsKey(dateStr,childId),JSON.stringify(list))}
// 指定した日・子どもの固定予定を取得する(本人分＋共通(family)分をまとめて返す)
function getEventsForDate(dateStr,childId){
 const own=getEventsRaw(dateStr,childId);
 const family=getEventsRaw(dateStr,'family');
 return [...own,...family].sort((a,b)=>(a.startTime||'99:99').localeCompare(b.startTime||'99:99'));
}
function toMinutesSafe(t){if(!t)return null;const[h,m]=String(t).split(':').map(Number);return h*60+(m||0)}
// 固定予定の時間帯を分単位のperiod配列にし、重なりを統合(和集合)する
function mergedBusyPeriods(dateStr,childId){
 const events=getEventsForDate(dateStr,childId).filter(e=>e.startTime&&e.endTime);
 const periods=events.map(e=>[toMinutesSafe(e.startTime),toMinutesSafe(e.endTime)]).sort((a,b)=>a[0]-b[0]);
 const merged=[];
 for(const p of periods){
  if(merged.length&&p[0]<=merged[merged.length-1][1]){merged[merged.length-1][1]=Math.max(merged[merged.length-1][1],p[1])}
  else merged.push([...p]);
 }
 return merged;
}
// 指定した開始時刻・所要時間が、固定予定の使用不可時間と重なる場合、重ならない次の時刻まで進める
function avoidBusyPeriods(startMin,durationMin,busyPeriods){
 let t=startMin;
 let moved=true;
 while(moved){
  moved=false;
  for(const[bStart,bEnd]of busyPeriods){
   if(t<bEnd&&(t+durationMin)>bStart){t=bEnd;moved=true;}
  }
 }
 return t;
}

function tasksForDate(d,id=current){
 const dk=dateKey(d);
 const k='stepup-v4-'+dk+'-'+id;
 const saved=JSON.parse(localStorage.getItem(k)||'{}');
 const studyTasks=(saved.customTasks?saved.customTasks:(dk===dateKey(TODAY)?data[id].tasks:[])).map(t=>t.length>=4?t:[t[0],t[1],t[2],t[3]||null]);
 const events=getEventsForDate(dk,id).map(e=>[e.startTime||'',`${e.title}`,e.endTime&&e.startTime?`${e.startTime}〜${e.endTime}`:'',null,EVENT_CATEGORY_LABELS[e.category]||'予定',e.id]);
 const merged=[...studyTasks.map(t=>[t[0],t[1],t[2],t[3],null,null]),...events];
 merged.sort((a,b)=>(a[0]||'99:99').localeCompare(b[0]||'99:99'));
 return merged;
}
function renderCalendar(){
 const y=calendarDate.getFullYear(),m=calendarDate.getMonth();
 monthTitle.textContent=`${y}年${m+1}月`;
 const first=new Date(y,m,1),start=new Date(y,m,1-first.getDay());
 calendarGrid.innerHTML='';
 for(let i=0;i<42;i++){
  const d=new Date(start);d.setDate(start.getDate()+i);const k=dateKey(d);const ev=tasksForDate(d);
  const b=document.createElement('button');b.className='day'+(d.getMonth()!==m?' muted':'')+(k===dateKey(selectedDate)?' selected':'')+(k===dateKey(TODAY)?' today':'');
  b.innerHTML=`<span class="day-number">${d.getDate()}</span>${ev.length?'<i class="day-dot"></i><span class="day-label">'+ev[0][1]+'</span>':''}`;
  b.onclick=()=>{selectedDate=d;renderCalendar();renderAgenda()};calendarGrid.appendChild(b);
 }
 renderAgenda();
 if(typeof updateReAdjustButtonVisibility==='function')updateReAdjustButtonVisibility();
}
function renderAgenda(){
 const ev=tasksForDate(selectedDate);
 agendaTitle.textContent=`${selectedDate.getMonth()+1}月${selectedDate.getDate()}日の予定`;
 agendaList.innerHTML=ev.length?ev.map(x=>{
  const isEvent=!!x[5];
  const label=isEvent?(x[4]||'予定'):'学習ミッション';
  const editBtns=isEvent?`<div class="event-actions"><button type="button" data-edit-event="${x[5]}">編集</button><button type="button" data-delete-event="${x[5]}">削除</button></div>`:'';
  return `<div class="agenda-item${isEvent?' agenda-item--event':''}"><time>${x[0]}</time><span><strong>${x[1]}</strong><small>${label}</small></span><em>${x[2]}</em>${editBtns}</div>`;
 }).join(''):'<div class="empty-agenda">予定はありません。休息や振り返りの時間にしましょう。</div>';
 bindEventActionButtons();
}
function openCalendar(){calendarPerson.textContent=(data[current]?.name||'学習')+' / 学習カレンダー';show(calendarScreen);renderCalendar()}
document.querySelectorAll('[data-nav]').forEach(btn=>btn.addEventListener('click',()=>{
 const dest=btn.dataset.nav;
 if(dest==='home') show(mission);
 else if(dest==='plan') openPlanner();
 else if(dest==='assignments') openAssignments();
 else if(dest==='materials') openMaterials();
 else if(dest==='growth') openGrowth();
 else if(dest==='rewards') location.href='study/rewards_'+current+'.html';
}));
// カレンダーは課題ページ上部の入口から開く（下タブには置かない、update89）。
// 戻るボタンも入口のある課題ページへ戻す。
document.querySelector('#openCalendarFromAssignments')?.addEventListener('click',openCalendar);
document.querySelector('#calendarBack').onclick=()=>openAssignments();
document.querySelector('#prevMonth').onclick=()=>{calendarDate=new Date(calendarDate.getFullYear(),calendarDate.getMonth()-1,1);renderCalendar()};
document.querySelector('#nextMonth').onclick=()=>{calendarDate=new Date(calendarDate.getFullYear(),calendarDate.getMonth()+1,1);renderCalendar()};
document.querySelector('#todayBtn').onclick=()=>{calendarDate=new Date(TODAY.getFullYear(),TODAY.getMonth(),1);selectedDate=new Date(TODAY);renderCalendar()};

// Sprint 50: 固定予定の追加・編集・削除
const eventFormEl=document.querySelector('#eventForm');
const openEventFormBtn=document.querySelector('#openEventFormBtn');
const eventTitleInput=document.querySelector('#eventTitle');
const eventDateInput=document.querySelector('#eventDate');
const eventStartInput=document.querySelector('#eventStart');
const eventEndInput=document.querySelector('#eventEnd');
const eventCategoryInput=document.querySelector('#eventCategory');
const eventNoteInput=document.querySelector('#eventNote');
const eventTargetInput=document.querySelector('#eventTarget');
const eventEditIdInput=document.querySelector('#eventEditId');
const saveEventBtn=document.querySelector('#saveEventBtn');
const deleteEventBtn=document.querySelector('#deleteEventBtn');
const eventFormTitle=document.querySelector('#eventFormTitle');

function openEventForm(existing){
 eventFormEl.classList.remove('hidden');
 if(existing){
  eventFormTitle.textContent='予定を編集';
  eventEditIdInput.value=existing.id;
  eventTitleInput.value=existing.title;
  eventDateInput.value=existing.date;
  eventStartInput.value=existing.startTime||'';
  eventEndInput.value=existing.endTime||'';
  eventCategoryInput.value=existing.category||'other';
  eventNoteInput.value=existing.note||'';
  eventTargetInput.value=existing.__ownerChildId||'family';
  deleteEventBtn.classList.remove('hidden');
 }else{
  eventFormTitle.textContent='予定を追加';
  eventEditIdInput.value='';
  eventTitleInput.value='';
  eventDateInput.value=dateKey(selectedDate);
  eventStartInput.value='';
  eventEndInput.value='';
  eventCategoryInput.value='club';
  eventNoteInput.value='';
  eventTargetInput.value=current;
  deleteEventBtn.classList.add('hidden');
 }
}
openEventFormBtn.onclick=()=>openEventForm(null);

saveEventBtn.onclick=()=>{
 const title=eventTitleInput.value.trim();
 if(!title)return;
 const dateStr=eventDateInput.value||dateKey(selectedDate);
 const targetChild=eventTargetInput.value;
 const editId=eventEditIdInput.value;
 const entry={
  id:editId||('event-'+Date.now()),
  type:'fixed-event',
  category:eventCategoryInput.value,
  title,
  date:dateStr,
  startTime:eventStartInput.value||null,
  endTime:eventEndInput.value||null,
  note:eventNoteInput.value||'',
  childId:targetChild
 };
 if(editId){
  // 編集：どのオーナー(iori/sakuya/family)に保存されているか分からないため、3つとも探して更新する
  ['iori','sakuya','family'].forEach(owner=>{
   const list=getEventsRaw(dateStr,owner);
   const idx=list.findIndex(e=>e.id===editId);
   if(idx>-1){
    if(owner===targetChild){list[idx]=entry;saveEventsRaw(dateStr,owner,list)}
    else{list.splice(idx,1);saveEventsRaw(dateStr,owner,list);const newList=getEventsRaw(dateStr,targetChild);newList.push(entry);saveEventsRaw(dateStr,targetChild,newList)}
   }
  });
 }else{
  const list=getEventsRaw(dateStr,targetChild);
  list.push(entry);
  saveEventsRaw(dateStr,targetChild,list);
 }
 eventFormEl.classList.add('hidden');
 renderCalendar();
 render();
};

deleteEventBtn.onclick=()=>{
 const editId=eventEditIdInput.value;
 if(!editId)return;
 if(!confirm('この予定を削除しますか？'))return;
 const dateStr=eventDateInput.value||dateKey(selectedDate);
 ['iori','sakuya','family'].forEach(owner=>{
  const list=getEventsRaw(dateStr,owner);
  const filtered=list.filter(e=>e.id!==editId);
  if(filtered.length!==list.length)saveEventsRaw(dateStr,owner,filtered);
 });
 eventFormEl.classList.add('hidden');
 renderCalendar();
 render();
};

// agendaList内の編集・削除ボタンにイベントを登録(再描画のたびに呼び出す)
function bindEventActionButtons(){
 document.querySelectorAll('[data-edit-event]').forEach(b=>b.onclick=()=>{
  const id=b.dataset.editEvent;
  const dateStr=dateKey(selectedDate);
  let found=null,owner=null;
  ['iori','sakuya','family'].forEach(o=>{
   const item=getEventsRaw(dateStr,o).find(e=>e.id===id);
   if(item){found=item;owner=o}
  });
  if(found){found.__ownerChildId=owner;openEventForm(found)}
 });
 document.querySelectorAll('[data-delete-event]').forEach(b=>b.onclick=()=>{
  if(!confirm('この予定を削除しますか？'))return;
  const id=b.dataset.deleteEvent;
  const dateStr=dateKey(selectedDate);
  ['iori','sakuya','family'].forEach(owner=>{
   const list=getEventsRaw(dateStr,owner);
   const filtered=list.filter(e=>e.id!==id);
   if(filtered.length!==list.length)saveEventsRaw(dateStr,owner,filtered);
  });
  renderCalendar();
  render();
 });
}

// ============================================================
// どこスタ連携：UI配線(開くボタン・記録フォーム・履歴表示・編集・削除・復習済み切替)
// ============================================================
const openDokosutaBtn=document.querySelector('#openDokosutaBtn');
const dokosutaFallback=document.querySelector('#dokosutaFallback');
if(openDokosutaBtn)openDokosutaBtn.onclick=()=>{
 const win=window.open(DOKOSUTA_URL,'_blank','noopener,noreferrer');
 if(!win||win.closed||typeof win.closed==='undefined'){
  if(dokosutaFallback)dokosutaFallback.classList.remove('hidden');
 }else{
  if(dokosutaFallback)dokosutaFallback.classList.add('hidden');
 }
};

const dokosutaFormEl=document.querySelector('#dokosutaForm');
const toggleDokosutaFormBtn=document.querySelector('#toggleDokosutaFormBtn');
const dokosutaDateInput=document.querySelector('#dokosutaDate');
const dokosutaChildInput=document.querySelector('#dokosutaChild');
const dokosutaSubjectInput=document.querySelector('#dokosutaSubject');
const dokosutaUnitInput=document.querySelector('#dokosutaUnit');
const dokosutaMinutesInput=document.querySelector('#dokosutaMinutes');
const dokosutaContentInput=document.querySelector('#dokosutaContent');
const dokosutaMistakesInput=document.querySelector('#dokosutaMistakes');
const dokosutaUnclearInput=document.querySelector('#dokosutaUnclear');
const dokosutaReviewAgainInput=document.querySelector('#dokosutaReviewAgain');
const dokosutaMemoInput=document.querySelector('#dokosutaMemo');
const dokosutaEditIdInput=document.querySelector('#dokosutaEditId');
const saveDokosutaBtn=document.querySelector('#saveDokosutaBtn');
const deleteDokosutaBtn=document.querySelector('#deleteDokosutaBtn');

function openDokosutaForm(existing){
 if(!dokosutaFormEl)return;
 dokosutaFormEl.classList.remove('hidden');
 if(existing){
  dokosutaEditIdInput.value=existing.id;
  dokosutaDateInput.value=existing.date;
  dokosutaChildInput.value=existing.childId;
  dokosutaSubjectInput.value=existing.subject;
  dokosutaUnitInput.value=existing.unit||'';
  dokosutaMinutesInput.value=existing.minutes||0;
  dokosutaContentInput.value=existing.content||'';
  dokosutaMistakesInput.value=existing.mistakes||0;
  dokosutaUnclearInput.value=existing.unclear||'';
  dokosutaReviewAgainInput.checked=!!existing.reviewAgain;
  dokosutaMemoInput.value=existing.memo||'';
  deleteDokosutaBtn.classList.remove('hidden');
 }else{
  dokosutaEditIdInput.value='';
  dokosutaDateInput.value=dateKey(TODAY);
  dokosutaChildInput.value=current;
  dokosutaSubjectInput.value='国語';
  dokosutaUnitInput.value='';
  dokosutaMinutesInput.value='';
  dokosutaContentInput.value='';
  dokosutaMistakesInput.value='';
  dokosutaUnclearInput.value='';
  dokosutaReviewAgainInput.checked=false;
  dokosutaMemoInput.value='';
  deleteDokosutaBtn.classList.add('hidden');
 }
}
if(toggleDokosutaFormBtn)toggleDokosutaFormBtn.onclick=()=>{
 if(dokosutaFormEl.classList.contains('hidden'))openDokosutaForm(null);
 else dokosutaFormEl.classList.add('hidden');
};

if(saveDokosutaBtn)saveDokosutaBtn.onclick=()=>{
 const childId=dokosutaChildInput.value;
 const editId=dokosutaEditIdInput.value;
 const now=new Date().toISOString();
 const entry={
  id:editId||('dokosuta-'+Date.now()),
  date:dokosutaDateInput.value||dateKey(TODAY),
  childId,
  subject:dokosutaSubjectInput.value,
  unit:dokosutaUnitInput.value.trim(),
  minutes:Math.max(0,Math.floor(Number(dokosutaMinutesInput.value)||0)),
  content:dokosutaContentInput.value.trim(),
  mistakes:Math.max(0,Math.floor(Number(dokosutaMistakesInput.value)||0)),
  unclear:dokosutaUnclearInput.value.trim(),
  reviewAgain:dokosutaReviewAgainInput.checked,
  memo:dokosutaMemoInput.value.trim(),
  reviewed:false,
  createdAt:now,
  updatedAt:now
 };
 if(editId){
  // 編集：どの子どものログにあるか分からないため両方探す(対象変更にも対応)
  ['iori','sakuya'].forEach(owner=>{
   const list=getDokosutaLog(owner);
   const idx=list.findIndex(e=>e.id===editId);
   if(idx>-1){
    entry.createdAt=list[idx].createdAt;
    entry.reviewed=list[idx].reviewed;
    if(owner===childId){list[idx]=entry;saveDokosutaLog(owner,list)}
    else{list.splice(idx,1);saveDokosutaLog(owner,list);const newList=getDokosutaLog(childId);newList.unshift(entry);saveDokosutaLog(childId,newList)}
   }
  });
 }else{
  const list=getDokosutaLog(childId);
  list.unshift(entry);
  saveDokosutaLog(childId,list);
 }
 dokosutaFormEl.classList.add('hidden');
 renderDokosutaHistory();
};

if(deleteDokosutaBtn)deleteDokosutaBtn.onclick=()=>{
 const editId=dokosutaEditIdInput.value;
 if(!editId)return;
 if(!confirm('この学習記録を削除しますか？'))return;
 ['iori','sakuya'].forEach(owner=>{
  const list=getDokosutaLog(owner);
  const filtered=list.filter(e=>e.id!==editId);
  if(filtered.length!==list.length)saveDokosutaLog(owner,filtered);
 });
 dokosutaFormEl.classList.add('hidden');
 renderDokosutaHistory();
};

function renderDokosutaHistory(){
 const historyEl=document.querySelector('#dokosutaHistory');
 if(!historyEl)return;
 const list=getDokosutaLog(current).slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.createdAt||'').localeCompare(a.createdAt||''));
 historyEl.innerHTML=list.length?list.map(e=>`
  <article class="dokosuta-history-item ${e.reviewed?'is-reviewed':''}">
   <div class="dokosuta-history-main">
    <b>${e.date}</b><span>${e.subject}${e.unit?'／'+e.unit:''}</span>
    <small>${e.minutes}分・間違い${e.mistakes}問${e.reviewAgain?'・復習希望':''}${e.reviewed?'・復習済み':''}</small>
   </div>
   <div class="dokosuta-history-actions">
    <button type="button" data-dokosuta-edit="${e.id}">編集</button>
    <button type="button" data-dokosuta-toggle-reviewed="${e.id}">${e.reviewed?'未完了に戻す':'復習済みにする'}</button>
    <button type="button" data-dokosuta-delete="${e.id}">削除</button>
   </div>
  </article>
 `).join(''):'<p class="dokosuta-empty">まだ記録がありません。</p>';

 historyEl.querySelectorAll('[data-dokosuta-edit]').forEach(b=>b.onclick=()=>{
  const id=b.dataset.dokosutaEdit;
  const item=getDokosutaLog(current).find(e=>e.id===id);
  if(item)openDokosutaForm(item);
 });
 historyEl.querySelectorAll('[data-dokosuta-delete]').forEach(b=>b.onclick=()=>{
  if(!confirm('この学習記録を削除しますか？'))return;
  const id=b.dataset.dokosutaDelete;
  const list=getDokosutaLog(current).filter(e=>e.id!==id);
  saveDokosutaLog(current,list);
  renderDokosutaHistory();
 });
 historyEl.querySelectorAll('[data-dokosuta-toggle-reviewed]').forEach(b=>b.onclick=()=>{
  const id=b.dataset.dokosutaToggleReviewed;
  const list=getDokosutaLog(current);
  const item=list.find(e=>e.id===id);
  if(item){item.reviewed=!item.reviewed;item.updatedAt=new Date().toISOString();saveDokosutaLog(current,list);renderDokosutaHistory()}
 });
}

// Sprint 50: 「今日の計画を再調整」。固定予定は維持し、未完了の学習予定だけを
// 空き時間(固定予定と重ならない時間)へ再配置する。完了済みは動かさない。適用を押すまで保存しない。
const reAdjustPlanBtn=document.querySelector('#reAdjustPlanBtn');
function updateReAdjustButtonVisibility(){
 if(!reAdjustPlanBtn)return;
 const dk=dateKey(selectedDate);
 const hasEvents=getEventsForDate(dk,current).length>0;
 reAdjustPlanBtn.classList.toggle('hidden',!(hasEvents&&dk===dateKey(TODAY)));
}
if(reAdjustPlanBtn)reAdjustPlanBtn.onclick=()=>{
 const dk=dateKey(TODAY);
 const saved=JSON.parse(localStorage.getItem(key())||'{}');
 const currentTasks=(saved.customTasks||data[current].tasks).map(t=>t.length>=4?t:[t[0],t[1],t[2],t[3]||null]);
 const checks=saved.checks||{};
 const busy=mergedBusyPeriods(dk,current);
 const kept=[];//完了済みはそのまま
 const pending=[];//未完了は再配置対象
 currentTasks.forEach((t,i)=>{if(checks[i])kept.push(t);else pending.push(t)});
 let clock=Math.max(360,...kept.map(t=>toMinutes(t[0])+ (parseInt(t[2])||30)));//完了済みの後から、最低6:00から
 if(!kept.length)clock=360;
 const result=[...kept];
 pending.forEach(t=>{
  const duration=parseInt(t[2])||30;
  clock=avoidBusyPeriods(clock,duration,busy);
  result.push([asTime(clock),t[1],t[2],t[3]]);
  clock+=duration+10;
 });
 result.sort((a,b)=>toMinutes(a[0])-toMinutes(b[0]));
 generatedPlan=result;
 planPreview.innerHTML=result.map((t,i)=>`<article><b>${String(i+1).padStart(2,'0')}</b><time>${t[0]}</time><span><strong>${t[1]}</strong><small>${t[2]}</small></span></article>`).join('');
 applyPlanBtn.disabled=false;
 show(plannerScreen);
};



// Materials
const defaultMaterials={
 iori:[
  {name:'数学 新研究',subject:'数学',priority:'urgent',note:'今日の最優先・完了目標',current:42,total:180,todayFrom:42,todayTo:55},
  {name:'社会 新研究',subject:'社会',priority:'urgent',note:'今日の最優先・完了目標',current:30,total:150,todayFrom:30,todayTo:44},
  {name:'ことばのきまり',subject:'国語',priority:'urgent',note:'提出課題',current:18,total:42,todayFrom:18,todayTo:42},
  {name:'英語 新研究',subject:'英語',priority:'school',note:'夏休み課題',current:26,total:160,todayFrom:26,todayTo:34},
  {name:'歴史の学習',subject:'社会',priority:'review',note:'1・2年の復習',current:12,total:80,todayFrom:12,todayTo:18},
  {name:'ジョイフルワーク',subject:'英語',priority:'school',note:'学校の宿題',current:8,total:60,todayFrom:8,todayTo:14}
 ],
 sakuya:[] // update85: 夏休み初期データは片付け済み。新規端末でも復活させない
};
let materialFilter='all';
function materialKey(){return 'stepup-materials-'+current}
function getMaterials(){
 const saved=JSON.parse(localStorage.getItem(materialKey())||'null');
 if(saved)return current==='sakuya'&&Array.isArray(saved)?saved.filter(x=>!isSakuyaSummerMaterial(x)):saved;
 // Sprint 49: 初回はDate.now()ベースの不安定なIDで生成せず、
 // 生成した時点で即座に保存し、以降は同じ安定したIDを使い続ける。
 // （これにより「描画時のID」と「クリック時に再取得したID」が一致するようになる）
 const list=defaultMaterials[current].map((x,i)=>({...x,id:`${current}-material-${i}`,done:false}));
 saveMaterials(list);
 return list;
}
function saveMaterials(list){localStorage.setItem(materialKey(),JSON.stringify(list))}
function renderMaterials(){
 const list=getMaterials();const filtered=materialFilter==='all'?list:list.filter(x=>x.priority===materialFilter);
 materialList.innerHTML=filtered.length?filtered.map(x=>{const total=Number(x.total||100),currentPage=Number(x.current||0),pct=Math.min(100,Math.round(currentPage/total*100));return `<article class="material-item ${x.priority} ${x.done?'done':''}"><div><small>${x.subject} / ${x.priority==='urgent'?'PRIORITY':x.priority==='school'?'SCHOOL':'REVIEW'}</small><h2>${x.name}</h2><p>${x.note||''}</p><div class="page-target"><span>今日 P${x.todayFrom||'-'}〜${x.todayTo||'-'}</span><b>現在 P${currentPage} / ${total}</b></div><div class="material-progress"><i style="width:${pct}%"></i></div><em>残り ${Math.max(0,total-currentPage)}ページ</em></div><div class="material-actions"><button data-progress-id="${x.id}">＋進捗</button><button data-material-id="${x.id}">${x.done?'戻す':'完了'}</button></div></article>`}).join(''):'<div class="empty-state">この条件の教材はありません。</div>';
 document.querySelectorAll('[data-material-id]').forEach(b=>b.onclick=()=>{const all=getMaterials();const item=all.find(x=>String(x.id)===b.dataset.materialId);if(!item)return;item.done=!item.done;item.current=item.done?Number(item.total||100):0;saveMaterials(all);syncLearningProgress(current,item.name,item.current,item.total);renderMaterials()});
 document.querySelectorAll('[data-progress-id]').forEach(b=>b.onclick=()=>{const all=getMaterials();const item=all.find(x=>String(x.id)===b.dataset.progressId);if(!item)return;const total=Number(item.total||9999);item.current=Math.max(0,Math.min(total,Number(item.current||0)+1));item.done=item.current>=total;saveMaterials(all);syncLearningProgress(current,item.name,item.current,item.total);renderMaterials()});
 renderNotebookSection();
 renderLinkShelf();
}

// ============================================================
// NotebookLM連携（登録済みURLを新しいタブで開くだけ。API連携・自動取得は行わない）
// URLは子ども→教材→教科の3階層構造でこの1か所にまとめて管理する。
// 各教科の下に将来「プロンプトをコピー」等の補助ボタンを追加しやすいよう、
// ボタン生成はSUBJECT_LABELS配列を基準にした共通ループにしている。
// ============================================================
const notebookLinks = {
 sakuya: {
  summerSchool: {
   english: "https://notebook.google.com/notebook/1fc70cd4-8f7b-491d-afab-c017bbd896ed",
   math: "https://notebook.google.com/notebook/b2b791fc-ece6-41e0-9c10-a43a4bd5e9e3",
   science: "https://notebook.google.com/notebook/6f74d340-780f-4494-bdbd-1aafe2a2a51c",
   social: "https://notebook.google.com/notebook/9d79ac0c-7ff4-4e9f-af38-9070766f49c9",
   japanese: "https://notebook.google.com/notebook/b27f8756-eca2-4942-a248-aeb0a06ffd1a"
  }
 },
 iori: {
  shinKenkyu: {
   english: "",
   math: "",
   science: "",
   social: "",
   japanese: ""
  }
 }
};
// 子どもの内部キー → 対応する教材の内部キー・表示名
const NOTEBOOK_MATERIAL_BY_CHILD={
 sakuya:{materialId:'summerSchool',materialLabel:'NotebookLM'}, // update85: 夏の教材名は表示しない（リンク自体は実力テスト総復習にも使えるため残す）
 iori:{materialId:'shinKenkyu',materialLabel:'新研究'}
};
// 教科の内部キー → 表示名・アイコン(表示名と内部キーを混同しないよう分離)
const NOTEBOOK_SUBJECTS=[
 {id:'english',label:'英語',icon:'📘'},
 {id:'math',label:'数学',icon:'📗'},
 {id:'science',label:'理科',icon:'🧪'},
 {id:'social',label:'社会',icon:'🌍'},
 {id:'japanese',label:'国語',icon:'📖'}
];

// URLを開く共通処理：登録済みなら新しいタブ、未登録なら画面内通知を表示する。
function openNotebook(childId,materialId,subjectId){
 const url=notebookLinks?.[childId]?.[materialId]?.[subjectId]||'';
 if(!url){
  showNotebookNotice('NotebookLMのURLがまだ登録されていません');
  return;
 }
 window.open(url,'_blank','noopener,noreferrer');
}
function showNotebookNotice(message){
 const el=document.querySelector('#notebookNotice');
 if(!el)return;
 el.textContent=message;
 clearTimeout(window.notebookNoticeTimer);
 window.notebookNoticeTimer=setTimeout(()=>{if(el.textContent===message)el.textContent=''},3000);
}
// 現在選択中の子どもに対応する教材・5教科ボタンだけを描画する(両方同時表示しない)
function renderNotebookSection(){
 const sectionEl=document.querySelector('#notebookSection');
 const subEl=document.querySelector('#notebookSub');
 const buttonsEl=document.querySelector('#notebookButtons');
 if(!sectionEl||!subEl||!buttonsEl)return;
 // 朔埜のNotebookLMのみ登録済みのため、朔埜選択時だけセクションを表示する。
 // 壱凰選択時はセクション自体を非表示にする(準備中表示も出さない)。
 // notebookLinksのiori.shinKenkyu構造自体は将来用にそのまま残す。
 if(current!=='sakuya'){
  sectionEl.classList.add('hidden');
  subEl.textContent='';buttonsEl.innerHTML='';
  return;
 }
 sectionEl.classList.remove('hidden');
 const info=NOTEBOOK_MATERIAL_BY_CHILD[current];
 if(!info){subEl.textContent='';buttonsEl.innerHTML='';return}
 subEl.textContent=`${info.materialLabel} AI復習`;
 buttonsEl.innerHTML=NOTEBOOK_SUBJECTS.map(s=>
  `<button type="button" class="notebook-subject-btn" data-notebook-child="${current}" data-notebook-material="${info.materialId}" data-notebook-subject="${s.id}">
    <span class="notebook-subject-icon">${s.icon}</span>
    <span class="notebook-subject-text"><span class="notebook-subject-name">${s.label}</span><small class="notebook-subject-caption">NotebookLMで開く</small></span>
    <span class="notebook-subject-arrow">→</span>
   </button>`
 ).join('');
 buttonsEl.querySelectorAll('[data-notebook-subject]').forEach(b=>b.onclick=()=>{
  openNotebook(b.dataset.notebookChild,b.dataset.notebookMaterial,b.dataset.notebookSubject);
 });
}
function openMaterials(){materialsPerson.textContent=data[current].name+' / 学習ツール';renderNotebookSection();renderLinkShelf();show(materialsScreen)}
materialsBack.onclick=()=>show(mission);

// ============================================================
// リンク置き場（第2次改修-1）
// 学習ツール画面の既存セクション（NotebookLM・どこスタ連携）の下に、
// 子ども別のリンク一覧カードを追加する。index.htmlは変更しないため、
// カードのHTMLはこのコードが生成して #dokosutaCard の直後へ差し込む。
// 保存キー stepup-links-{childId} は stepup- 接頭辞を持つので、
// stepup-sync.js の同期対象（isSyncTarget）に含まれる。
// ============================================================
function linkShelfKey(childId){return 'stepup-links-'+childId}
function defaultLinks(childId){
 if(childId==='sakuya'){
  const nb=notebookLinks.sakuya.summerSchool;
  return [
   {name:'NotebookLM 英語',url:nb.english},
   {name:'NotebookLM 数学',url:nb.math},
   {name:'NotebookLM 理科',url:nb.science},
   {name:'❄️ 課題テスト対策（1/7・8）',url:'study/sakuya.html'}
  ];
 }
 // 壱凰の勉強ページは入試対策が主役になったため、入口の名前も実態に合わせる（update58）
 return [{name:'🎓 入試対策・勉強ページ',url:'study/iori.html'}];
}
function migrateIoriStudyLinkName(childId,list){
 // 既存の保存データ（localStorage／Firebase同期）に入っている旧名
 // 「📚 期末テスト対策」（study/iori.html へのリンク）だけを新名に書き換える。
 // 本人が自分で付けた別の名前や、朔埜側のリンクは上書きしない。
 // リンク自体が無い（✕で消した）場合は復活させない。
 if(!Array.isArray(list))return false;
 let changed=false;
 list.forEach(link=>{
  if(!link||typeof link!=='object')return;
  const url=String(link.url||'').trim().replace(/^\.\//,'');
  const name=String(link.name||'').trim().replace(/\s+/g,'');
  if(childId==='iori'&&(url==='study/iori.html'||url.endsWith('/study/iori.html'))&&(name==='📚期末テスト対策'||name==='期末テスト対策'||name==='📚 1月の実力テスト対策'||name==='1月の実力テスト対策')){
   link.name='🎓 入試対策・勉強ページ';
   changed=true;
  }
  if(childId==='sakuya'&&(url==='study/sakuya.html'||url.endsWith('/study/sakuya.html'))&&(name==='📚期末テスト対策'||name==='期末テスト対策'||name==='📚 1月の実力テスト対策'||name==='1月の実力テスト対策')){
   link.name='❄️ 課題テスト対策（1/7・8）';
   changed=true;
  }
 });
 return changed;
}
function getLinks(childId){
 // キーが無い時だけ初期値を投入する（既存データは上書きしない）
 if(localStorage.getItem(linkShelfKey(childId))===null){
  const list=defaultLinks(childId);
  saveLinks(childId,list);
  return list;
 }
 try{
  const parsed=JSON.parse(localStorage.getItem(linkShelfKey(childId))||'[]');
  const list=Array.isArray(parsed)?parsed:[];
  // 旧名の入口ボタンが保存データに残っていたら新名へ移行して保存し直す
  // （同期で旧名が戻ってきても、読み込みのたびに直る）
  if(migrateIoriStudyLinkName(childId,list))saveLinks(childId,list);
  return list;
 }catch(e){return []}
}
function saveLinks(childId,list){localStorage.setItem(linkShelfKey(childId),JSON.stringify(list))}
function ensureLinkShelfStyles(){
 // 登録済みリンクを「幅いっぱいの大きなボタン」として表示するためのスタイル。
 // styles.css と index.html は変更しないため、カード生成時に一度だけ差し込む。
 if(document.querySelector('#linkShelfStyle'))return;
 const style=document.createElement('style');
 style.id='linkShelfStyle';
 style.textContent='.link-shelf-list{display:flex;flex-direction:column;gap:10px}'
  +'.link-shelf-row{display:flex;align-items:center;gap:8px}'
  +'.link-shelf-open-btn{flex:1 1 auto;display:flex;align-items:center;justify-content:center;min-height:58px;padding:14px 16px;border-radius:14px;background:#d70725;color:#fff!important;font-size:17px;font-weight:700;line-height:1.35;text-align:center;text-decoration:none!important;box-shadow:0 6px 16px rgba(215,7,37,.28)}'
  +'.link-shelf-open-btn:active{opacity:.85}'
  +'.link-shelf-delete{flex:0 0 auto;width:40px;height:40px;border-radius:10px;border:1px solid rgba(127,127,127,.5);background:transparent;color:inherit;opacity:.6;font-size:15px;line-height:1;cursor:pointer}';
 document.head.appendChild(style);
}
function ensureLinkShelfCard(){
 ensureLinkShelfStyles();
 let card=document.querySelector('#linkShelfCard');
 if(card)return card;
 card=document.createElement('section');
 card.id='linkShelfCard';
 card.className='card link-shelf-card';
 card.innerHTML=`
  <div class="card-title"><span>🔗</span><h2>リンク置き場</h2></div>
  <div id="linkShelfList" class="link-shelf-list"></div>
  <div class="link-shelf-form">
   <label>名前<input id="linkShelfName" type="text" placeholder="例：英語の動画"></label>
   <label>URL<input id="linkShelfUrl" type="url" placeholder="https://..."></label>
   <button id="linkShelfAddBtn" type="button">追加</button>
  </div>`;
 // 入試対策・実力テスト対策の入口が一番上に来るよう、NotebookLM・どこスタより前に置く（2026-12-16 本人指示）
 const nb=document.querySelector('#notebookSection');
 if(nb&&nb.parentNode){nb.parentNode.insertBefore(card,nb)}
 else{document.querySelector('#materials .utility-wrap')?.appendChild(card)}
 card.querySelector('#linkShelfAddBtn').onclick=()=>{
  const nameEl=card.querySelector('#linkShelfName'),urlEl=card.querySelector('#linkShelfUrl');
  const name=nameEl.value.trim(),url=urlEl.value.trim();
  if(!name||!url){showNotebookNotice('リンクの名前とURLを入力してください');return}
  const list=getLinks(current);
  list.push({name,url});
  saveLinks(current,list);
  nameEl.value='';urlEl.value='';
  renderLinkShelf();
 };
 return card;
}
function renderLinkShelf(){
 const card=ensureLinkShelfCard();
 const listEl=card.querySelector('#linkShelfList');
 if(!listEl)return;
 const list=getLinks(current);
 // 勉強ページ（study/iori.html・study/sakuya.html）への入口を先頭に表示する
 const order=list.map((link,i)=>({link,i})).sort((a,b)=>{
  const rank=x=>/study\/(iori|sakuya)\.html/.test(String(x.link.url||''))?0:1;
  return rank(a)-rank(b)||a.i-b.i;
 });
 listEl.innerHTML=list.length?order.map(({link,i})=>`
  <div class="link-shelf-row">
   <a class="link-shelf-open link-shelf-open-btn" href="${escapeHtml(link.url||'')}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.name||'リンク')}</a>
   <button type="button" class="link-shelf-delete" data-link-delete="${i}" aria-label="このリンクを削除">✕</button>
  </div>`).join(''):'<div class="empty-state">リンクはまだありません。下の欄から追加できます。</div>';
 listEl.querySelectorAll('[data-link-delete]').forEach(b=>b.onclick=()=>{
  const links=getLinks(current);
  links.splice(Number(b.dataset.linkDelete),1);
  saveLinks(current,links);
  renderLinkShelf();
 });
}
addMaterialBtn.onclick=()=>materialForm.classList.toggle('hidden');
materialFilters.querySelectorAll('button').forEach(b=>b.onclick=()=>{materialFilter=b.dataset.filter;materialFilters.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));renderMaterials()});
saveMaterialBtn.onclick=()=>{const name=newMaterialName.value.trim();if(!name)return;const list=getMaterials();list.push({id:Date.now(),name,subject:newMaterialSubject.value,priority:newMaterialPriority.value,note:'追加した教材',current:0,total:100,todayFrom:1,todayTo:5,done:false});saveMaterials(list);newMaterialName.value='';materialForm.classList.add('hidden');renderMaterials()};

// Growth
function openGrowth(){renderGrowth();renderPersonalCoach();show(growthScreen)}
function renderGrowth(){
 growthPerson.textContent=data[current].name+' / 成長記録';
 const saved=JSON.parse(localStorage.getItem(key())||'{}');const checks=saved.checks||{};const total=activeTasks().length;const done=Object.values(checks).filter(Boolean).length;const fin=finalsRateParts(current);const rate=(total+fin.total)?Math.round((done+fin.done)/(total+fin.total)*100):0; // 達成率(%)のみ期末対策も含めた統一式にする(done=完了ミッション数は計画分のみのまま)
 growthRate.textContent=rate+'%';growthDone.textContent=done;growthStreak.textContent=(done?3:1)+'日';growthStep.textContent=saved.step||'まだ記録がありません。小さな成長を一つ残そう。';
 const base=current==='iori'?[42,58,35,71,64,50,rate]:[30,45,52,40,68,55,rate];const days=['月','火','水','木','金','土','今日'];
 weekBars.innerHTML=base.map((v,i)=>`<div class="week-bar ${i===6?'today':''}"><span>${v}%</span><i style="height:${Math.max(v,4)}%"></i><b>${days[i]}</b></div>`).join('');
 const achievements=[];if(done)achievements.push(`${done}個のミッションを完了できた`);if(rate>=50)achievements.push('予定の半分以上を進めた');if(saved.step)achievements.push('今日のStep Upを自分の言葉で残した');
 const completedAssignments=ProgressEngine.getAll(current).filter(a=>a.done).length;
 if(completedAssignments)achievements.push(`${completedAssignments}件の課題を完了できた`);
 if(current==='iori'){
  const physicsDone=ProgressEngine.getAll('iori').filter(a=>a.title.startsWith('家庭教師 物理')&&a.done).length;
  achievements.push(`家庭教師 物理　${physicsDone}／${IORI_TUTOR_PHYSICS_TOTAL_DAYS}日完了`);
 }
 achievementList.innerHTML=achievements.length?achievements.map(x=>`<div class="achievement"><i>✓</i><strong>${x}</strong></div>`).join(''):'<div class="empty-state">最初のミッションを完了すると、ここに成長が表示されます。</div>';
 renderGrowthCoins();
 renderGrowthScores();
 if(typeof renderGrowthQuest2==='function')renderGrowthQuest2();
}
// ==== GROWTH SCORES START (update70: テスト点数・内申を成長タブに表示) ====
// study/scores.html が保存する stepup-scores-{childId} を読み、成長タブの
// 「04 テストの点数・内申」セクションに表示する。苦手判定は scores.html と
// 同じロジック（テストは平均75未満の低い2教科、内申は評定2以下）。
const GROWTH_SCORE_SUBJECTS=['国語','数学','英語','理科','社会','音楽','美術','保健体育','技術家庭'];
const GROWTH_SCORE_TERMS=['1学期','2学期','3学期'];
// 満点（2026-12-16 本人指示）: 朔埜の音楽・美術・技術家庭は50点満点、他は100点満点。
// scores.html と同じ判定。既存データで50を超える値はその記録だけ100点満点として扱う。
const GROWTH_HALF_SCORE_SUBJECTS=['音楽','美術','技術家庭'];
function growthSubjectFullScore(childId,subject){
  return (childId==='sakuya'&&GROWTH_HALF_SCORE_SUBJECTS.includes(subject))?50:100;
}
function growthRecordFullScore(childId,subject,value){
  const full=growthSubjectFullScore(childId,subject);
  if(full===50&&typeof value==='number'&&value>50)return 100;
  return full;
}
function growthFmtScore(childId,subject,value){
  const full=growthRecordFullScore(childId,subject,value);
  return full===100?`${value}点`:`${value}/${full}点`;
}
function growthScoresEsc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function loadGrowthScores(childId){
  try{
    const v=JSON.parse(localStorage.getItem('stepup-scores-'+childId));
    if(v&&typeof v==='object'){
      if(!Array.isArray(v.tests))v.tests=[];
      if(!v.naishin||typeof v.naishin!=='object'||Array.isArray(v.naishin))v.naishin={};
      return v;
    }
  }catch(e){}
  return{tests:[],naishin:{}};
}
function growthSubjectStats(data,childId){
  const tests=data.tests.map((t,i)=>({t,i}))
    .sort((a,b)=>a.t.date!==b.t.date?(a.t.date<b.t.date?-1:1):a.i-b.i)
    .map(x=>x.t);
  const stats=GROWTH_SCORE_SUBJECTS.map(s=>{
    const vals=[];
    tests.forEach(t=>{if(t.scores&&typeof t.scores[s]==='number'){
      const full=growthRecordFullScore(childId,s,t.scores[s]);
      vals.push({score:t.scores[s],full,pct:t.scores[s]/full*100});
    }});
    if(!vals.length)return{subject:s,count:0,weak:false};
    const latest=vals[vals.length-1];
    const prev=vals.length>=2?vals[vals.length-2]:null;
    const avgPct=vals.reduce((a,v)=>a+v.pct,0)/vals.length;
    const full=growthSubjectFullScore(childId,s);
    return{subject:s,count:vals.length,full,latest:latest.score,latestFull:latest.full,latestPct:latest.pct,
      // average は割合換算の平均（100点換算）。averageScore は満点スケールでの平均
      average:Math.round(avgPct*10)/10,
      averageScore:Math.round(avgPct*full/100*10)/10,
      delta:(prev&&prev.full===latest.full)?latest.score-prev.score:null,weak:false};
  });
  const withData=stats.filter(s=>s.count>0);
  if(withData.length>=3){
    withData.slice().sort((a,b)=>a.average-b.average).slice(0,2)
      .forEach(s=>{if(s.average<75)s.weak=true;});
  }
  return stats;
}
function growthNaishinStats(data){
  const termTotals=GROWTH_SCORE_TERMS.filter(term=>data.naishin[term]).map(term=>{
    const g=data.naishin[term];
    const entered=Object.keys(g).length;
    const total=Object.keys(g).reduce((a,s)=>a+g[s],0);
    return{term,total,entered,complete:entered===GROWTH_SCORE_SUBJECTS.length};
  });
  const subjects=GROWTH_SCORE_SUBJECTS.map(s=>{
    let latest=null,latestTerm=null;
    GROWTH_SCORE_TERMS.forEach(term=>{
      const g=data.naishin[term];
      if(g&&typeof g[s]==='number'){latest=g[s];latestTerm=term;}
    });
    return{subject:s,latest,latestTerm,weak:latest!==null&&latest<=2};
  });
  return{termTotals,subjects};
}
function growthBarColor(score){return score>=80?'#2b8a3e':(score>=60?'#f08c00':'#e03131');}
function growthDeltaHtml(delta){
  if(delta===null||delta===undefined)return'';
  if(delta>0)return` <span class="gs-up">↑+${delta}</span>`;
  if(delta<0)return` <span class="gs-down">↓${delta}</span>`;
  return' <span class="gs-flat">→±0</span>';
}
function growthScoresHtml(childId){
  const data=loadGrowthScores(childId);
  const link=`<a class="gs-link" href="study/scores.html?child=${childId}">🎯 点数・内申を入力する</a>`;
  const stats=growthSubjectStats(data,childId);
  const withData=stats.filter(s=>s.count>0);
  const ns=growthNaishinStats(data);
  if(!withData.length&&!ns.termTotals.length){
    return`<p class="gs-note">まだ点数・内申の入力がありません。テストの点数を入力すると+50コイン、内申を9教科そろえて入力すると学期ごとに+100コイン。苦手な科目もここで見えるようになります。</p>${link}`;
  }
  let html='';
  if(withData.length){
    const weakNames=withData.filter(s=>s.weak).map(s=>s.subject);
    if(weakNames.length)html+=`<p class="gs-note">いまの苦手かも：<strong>${growthScoresEsc(weakNames.join('・'))}</strong>（割合で見て平均が低めの教科）</p>`;
    else if(withData.length>=3)html+='<p class="gs-note"><strong>バランスよく取れてるね！</strong>この調子でいこう。</p>';
    stats.forEach(s=>{
      if(!s.count)return;
      const avgText=s.full===100?`平均 ${s.average}点`:`平均 ${s.averageScore}/${s.full}点`;
      html+=`<div class="gs-row"><div class="gs-head"><span class="gs-name">${growthScoresEsc(s.subject)}</span><span class="gs-latest">${growthFmtScore(childId,s.subject,s.latest)}</span>${growthDeltaHtml(s.delta)}<span class="gs-sub">${avgText}（${s.count}回分）</span>${s.weak?'<span class="gs-weak">苦手かも</span>':''}</div><div class="gs-bar"><div class="gs-fill" style="width:${Math.min(100,s.latestPct)}%;background:${growthBarColor(s.latestPct)}"></div></div></div>`;
    });
  }
  if(ns.termTotals.length){
    html+='<h3 class="gs-h3">内申点</h3>';
    ns.termTotals.forEach(t=>{
      html+=`<p class="gs-note"><strong>${growthScoresEsc(t.term)}</strong>：合計 ${t.total}点${t.complete?'（45点満点）':`（${t.entered}教科入力済み）`}</p>`;
    });
    ns.subjects.forEach(s=>{
      if(s.latest===null)return;
      const color=s.latest>=4?'#2b8a3e':(s.latest===3?'#f08c00':'#e03131');
      html+=`<div class="gs-row"><div class="gs-head"><span class="gs-name">${growthScoresEsc(s.subject)}</span><span class="gs-latest">${s.latest}</span><span class="gs-sub">${growthScoresEsc(s.latestTerm)}</span>${s.weak?'<span class="gs-weak">苦手かも</span>':''}</div><div class="gs-bar"><div class="gs-fill" style="width:${s.latest/5*100}%;background:${color}"></div></div></div>`;
    });
  }
  return html+link;
}
function renderGrowthScores(){
  const box=document.querySelector('#growthScores');
  if(box)box.innerHTML=growthScoresHtml(current);
}
// 同期で他端末の入力が届いたら成長タブ表示にも反映する。stepup-sync.js は
// 同一タブ内で localStorage を直接書き換えるため storage イベントは発火
// しない（別タブでは発火する）。そのため3秒ごとの点検も併用する。
let growthScoresLastKey=null,growthScoresLastRaw=null;
let growthCoinsLastKey=null,growthCoinsLastRaw=null,growthCashoutLastRaw=null;
function refreshGrowthScoresIfChanged(){
  const screen=document.querySelector('#growth');
  if(!screen||!screen.classList.contains('active'))return false;
  const key='stepup-scores-'+current;
  const coinsKey='stepup-coins-'+current;
  const cashoutKey='stepup-cashout-'+current;
  let raw=null,coinsRaw=null,cashoutRaw=null;
  try{raw=localStorage.getItem(key);coinsRaw=localStorage.getItem(coinsKey);cashoutRaw=localStorage.getItem(cashoutKey);}catch(e){return false;}
  const scoresChanged=!(key===growthScoresLastKey&&raw===growthScoresLastRaw);
  const coinsChanged=!(coinsKey===growthCoinsLastKey&&coinsRaw===growthCoinsLastRaw&&cashoutRaw===growthCashoutLastRaw);
  if(!scoresChanged&&!coinsChanged)return false;
  growthScoresLastKey=key;growthScoresLastRaw=raw;
  growthCoinsLastKey=coinsKey;growthCoinsLastRaw=coinsRaw;growthCashoutLastRaw=cashoutRaw;
  if(coinsChanged)renderGrowthCoins();
  if(scoresChanged)renderGrowthScores();
  return true;
}
if(typeof window!=='undefined'&&window.addEventListener){
  window.addEventListener('storage',e=>{if(e.key==='stepup-scores-'+current||e.key==='stepup-coins-'+current||e.key==='stepup-cashout-'+current)refreshGrowthScoresIfChanged();});
  setInterval(refreshGrowthScoresIfChanged,3000);
  window.GrowthScores={loadGrowthScores,growthSubjectStats,growthNaishinStats,growthScoresHtml,renderGrowthScores,refreshGrowthScoresIfChanged};
}
// ==== GROWTH SCORES END ====

// ==== GROWTH COINS START (update73: コイン残高・今月の目標を成長タブのトップに表示) ====
// ご褒美ページ（study/rewards_{childId}.html）への導線が遠いため、成長タブの
// 一番上にコインカードを置く。換金の計算は update72 のご褒美ページと同じ
// （2コイン=1円、月上限1,000円=2,000コイン、超えた分は翌月に繰り越し）。
// 換金ボタン自体はご褒美ページ側のまま、ここは表示とリンクのみ。
// 換金できる残高 = 累計 total − 換金済みコイン合計（total は減らさない）。
const GROWTH_COIN_RATE=2;
const GROWTH_COIN_MONTH_MAX=2000;
function loadGrowthCoins(childId){
  let total=0,history=[];
  try{
    const v=JSON.parse(localStorage.getItem('stepup-coins-'+childId));
    if(v&&typeof v==='object'){
      if(typeof v.total==='number'&&v.total>0)total=v.total;
      if(Array.isArray(v.history))history=v.history;
    }
  }catch(e){}
  let cashouts=[];
  try{
    const v=JSON.parse(localStorage.getItem('stepup-cashout-'+childId));
    if(Array.isArray(v))cashouts=v.filter(e=>e&&typeof e.date==='string'&&typeof e.coins==='number'&&e.coins>0&&typeof e.yen==='number'&&e.yen>0);
  }catch(e){}
  return{total,history,cashouts};
}
function growthCoinsStats(childId,ym){
  const data=loadGrowthCoins(childId);
  const used=data.cashouts.reduce((sum,e)=>sum+e.coins,0);
  const balance=Math.max(0,data.total-used);
  const month=ym||PLAN_DATE.slice(0,7);
  let monthCoins=0;
  data.history.forEach(e=>{if(e&&typeof e.date==='string'&&e.date.indexOf(month)===0&&typeof e.amount==='number')monthCoins+=e.amount;});
  return{
    total:data.total,
    balance,
    yen:Math.floor(balance/GROWTH_COIN_RATE),
    monthCoins,
    percent:Math.min(100,Math.round(monthCoins/GROWTH_COIN_MONTH_MAX*100)),
    remaining:Math.max(0,GROWTH_COIN_MONTH_MAX-monthCoins),
    achieved:monthCoins>=GROWTH_COIN_MONTH_MAX
  };
}
function growthCoinsHtml(childId){
  const st=growthCoinsStats(childId);
  const goal=st.achieved
    ?'🎉 今月は上限の1,000円分を達成したよ！<br>超えた分は来月に繰り越されるから、<br>貯め続けていいよ'
    :'あと'+st.remaining.toLocaleString()+'コインで、<br>上限の1,000円';
  return`<p class="gc-balance">🪙 換金できる残高<br><strong>${st.balance.toLocaleString()}コイン → ${st.yen.toLocaleString()}円</strong></p>`
    +`<p class="gc-note">今月あつめた分：${st.monthCoins.toLocaleString()}コイン<br>（月上限 ${GROWTH_COIN_MONTH_MAX.toLocaleString()}コイン）</p>`
    +`<div class="gc-bar"><div class="gc-fill" style="width:${st.percent}%"></div></div>`
    +`<p class="gc-goal">${goal}</p>`
    +`<a class="gc-link" href="study/rewards_${childId}.html">🎁 ご褒美ページを開く</a>`;
}
function renderGrowthCoins(){
  const box=document.querySelector('#growthCoins');
  if(box)box.innerHTML=growthCoinsHtml(current);
}
if(typeof window!=='undefined'){
  window.GrowthCoins={loadGrowthCoins,growthCoinsStats,growthCoinsHtml,renderGrowthCoins};
}
// ==== GROWTH COINS END ====


// ==== HOME QUEST START (update74: 復習キュー・育成EXP・5分着火タイマー・ストリーク) ====
// 五者会議ロードマップ第1弾。設計ルール:
// - コイン（お金）と育成EXPは別通貨。EXPは「自分でできた」復習でのみ増え、
//   1日上限30。同一問題は段階ごとに1回（段階が進むときだけ）。
// - 罰・没収・赤い×・否定語・兄弟順位は出さない。休息も記録の一部。
// - データ: stepup-review-queue-{childId} / stepup-exp-{childId} /
//   stepup-streak-{childId}（stepup- 接頭辞なので stepup-sync.js の同期に乗る）。
// - 一問一答ページ（study/ichimon_*.html）が間違いをキューへ登録する。
const HQ_EXP_PER_REVIEW=5;
const HQ_EXP_DAILY_CAP=30;
const HQ_EXP_LEVEL_STEP=100;
const HQ_REVIEW_MAX=3;
const HQ_TIMER_SECONDS={iori:900,sakuya:300}; // 長男は15分（2026-12-16に10分から変更）、次男は5分
function hqTimerSeconds(childId){return HQ_TIMER_SECONDS[childId]||300;}
function hqEsc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function hqAddDays(dateStr,n){
  const p=String(dateStr).split('-').map(Number);
  const d=new Date(p[0],p[1]-1,p[2]+n);
  return formatDateKey(d);
}
function hqLoadJson(key,fallback){
  try{const v=JSON.parse(localStorage.getItem(key));return v==null?fallback:v;}catch(e){return fallback;}
}
function hqSaveJson(key,value){
  try{localStorage.setItem(key,JSON.stringify(value));}catch(e){}
}
// ---- 復習キュー ----
function hqLoadQueue(childId){
  const v=hqLoadJson('stepup-review-queue-'+childId,[]);
  if(!Array.isArray(v))return[];
  return v.filter(it=>it&&typeof it.id==='string'&&typeof it.q==='string'&&typeof it.a==='string'&&typeof it.nextDate==='string')
    .map(it=>({id:it.id,page:it.page||'',subject:it.subject||'',q:it.q,a:it.a,
      stage:(typeof it.stage==='number'&&it.stage>=0&&it.stage<=2)?it.stage:0,
      nextDate:it.nextDate,addedAt:it.addedAt||it.nextDate,
      priority:['first','later','someday'].indexOf(it.priority)>=0?it.priority:''}));
}
const HQ_PRIORITY_RANK={first:0,'':1,later:2,someday:3};
function hqDueItems(queue,today,max){
  return queue.filter(it=>it.nextDate<=today)
    .sort((x,y)=>{
      const px=HQ_PRIORITY_RANK[x.priority||''],py=HQ_PRIORITY_RANK[y.priority||''];
      if(px!==py)return px-py;
      return x.nextDate<y.nextDate?-1:x.nextDate>y.nextDate?1:(x.addedAt<y.addedAt?-1:1);
    })
    .slice(0,max||HQ_REVIEW_MAX);
}
// 復習結果をキューへ反映する純粋関数。
// ok: stage+1（stage1=3日後、stage2=7日後、stage3=卒業で除去）、EXP対象。
// ng: stage0 に戻して翌日再出題（責める表示はしない）。
function hqApplyReview(queue,id,ok,today){
  let graduated=false,found=false;
  const next=[];
  queue.forEach(it=>{
    if(it.id!==id){next.push(it);return;}
    found=true;
    if(ok){
      const stage=it.stage+1;
      if(stage>=3){graduated=true;return;}
      next.push(Object.assign({},it,{stage:stage,nextDate:hqAddDays(today,stage===1?3:7)}));
    }else{
      next.push(Object.assign({},it,{stage:0,nextDate:hqAddDays(today,1)}));
    }
  });
  return{queue:next,found:found,graduated:graduated};
}
// ---- 育成EXP ----
function hqLoadExp(childId){
  const v=hqLoadJson('stepup-exp-'+childId,null);
  if(v&&typeof v==='object'&&typeof v.total==='number'&&v.total>=0){
    return{total:v.total,dailyDate:typeof v.dailyDate==='string'?v.dailyDate:'',
      dailyAmount:(typeof v.dailyAmount==='number'&&v.dailyAmount>0)?v.dailyAmount:0};
  }
  return{total:0,dailyDate:'',dailyAmount:0};
}
function hqAwardExp(childId,amount,today){
  const exp=hqLoadExp(childId);
  if(exp.dailyDate!==today){exp.dailyDate=today;exp.dailyAmount=0;}
  const gained=Math.max(0,Math.min(amount,HQ_EXP_DAILY_CAP-exp.dailyAmount));
  exp.total+=gained;exp.dailyAmount+=gained;
  hqSaveJson('stepup-exp-'+childId,exp);
  return{gained:gained,total:exp.total,dailyAmount:exp.dailyAmount,capped:gained<amount};
}
function hqExpLevel(total){
  const level=Math.floor(total/HQ_EXP_LEVEL_STEP)+1;
  const into=total%HQ_EXP_LEVEL_STEP;
  return{level:level,into:into,toNext:HQ_EXP_LEVEL_STEP-into,
    percent:Math.round(into/HQ_EXP_LEVEL_STEP*100)};
}
// ---- ストリーク＋休息モード ----
function hqLoadStreak(childId){
  const v=hqLoadJson('stepup-streak-'+childId,null);
  const days={};
  if(v&&typeof v==='object'&&v.days&&typeof v.days==='object'){
    Object.keys(v.days).forEach(k=>{if(v.days[k]==='done'||v.days[k]==='rest')days[k]=v.days[k];});
  }
  return{days:days,totalDays:Object.keys(days).filter(k=>days[k]==='done').length};
}
// kind='done' は rest を上書きする。kind='rest' は done を上書きしない。
function hqMarkStreak(childId,kind,today){
  const st=hqLoadStreak(childId);
  if(kind==='done')st.days[today]='done';
  else if(kind==='rest'&&st.days[today]!=='done')st.days[today]='rest';
  st.totalDays=Object.keys(st.days).filter(k=>st.days[k]==='done').length;
  hqSaveJson('stepup-streak-'+childId,st);
  return st;
}
function hqWeekDates(today){
  const p=String(today).split('-').map(Number);
  const d=new Date(p[0],p[1]-1,p[2]);
  const mondayOffset=(d.getDay()+6)%7; // 月曜=0
  const monday=hqAddDays(today,-mondayOffset);
  return[0,1,2,3,4,5,6].map(i=>hqAddDays(monday,i));
}
// ---- 表示文言（子別） ----
function hqWords(childId){
  if(childId==='sakuya')return{
    timerBtn:'ウォームアップ開始',timerSub:'5分ウォームアップで、<br>体も頭もあたためよう',timerMin:5,
    timerTitle:'ウォームアップ',timerDone:'ウォームアップ完了！',
    reviewSub:'リトライ練習で、できるを増やそう',
    streakHead:'トレーニングログ',expIcon:'🏀'};
  return{
    timerBtn:'まずは15分だけ',timerSub:'15分だけ、やってみよう。<br>それで十分な一歩',timerMin:15,
    timerTitle:'まずは15分だけ',timerDone:'今日の一歩、できたね',
    reviewSub:'できる問題を増やそう',
    streakHead:'積み重ねた一歩',expIcon:'⭐'};
}
function hqStreakHtml(childId,today){
  const st=hqLoadStreak(childId);
  const week=hqWeekDates(today);
  const labels=['月','火','水','木','金','土','日'];
  let weekDone=0;
  const stamps=week.map((date,i)=>{
    const kind=st.days[date];
    if(kind==='done')weekDone++;
    const cls=kind==='done'?'hq-stamp done':kind==='rest'?'hq-stamp rest':date===today?'hq-stamp today':'hq-stamp';
    const mark=kind==='done'?'✓':kind==='rest'?'休':'';
    return`<span class="hq-stamp-wrap"><span class="${cls}" style="animation-delay:${i*60}ms">${mark}</span><small>${labels[i]}</small></span>`;
  }).join('');
  const todayKind=st.days[today];
  const restBtn=todayKind==='rest'
    ?'<p class="hq-rest-note">今日は休息モード。<br>自分のペースで大丈夫。</p>'
    :todayKind==='done'
      ?'<p class="hq-rest-note">今日の丸、ついたね。<br>よく進んでる。</p>'
      :'<button type="button" class="hq-rest-btn" data-hq="rest">🌙 休息モードを使う</button>'
        +'<p class="hq-rest-note">自分のペースで。<br>休息しても記録はそのまま。</p>';
  return`<div class="hq-streak-head"><span class="hq-card-label">${hqWords(childId).streakHead}</span>`
    +`<span class="hq-streak-nums">今週取り組めた日 <strong>${weekDone}日</strong>　累計学習日数 <strong>${st.totalDays}日</strong></span></div>`
    +`<div class="hq-stamps">${stamps}</div>${restBtn}`;
}
function hqExpHtml(childId){
  const exp=hqLoadExp(childId);
  const lv=hqExpLevel(exp.total);
  const w=hqWords(childId);
  return`<div class="hq-exp-head"><span class="hq-card-label">${w.expIcon} 育成EXP</span>`
    +`<span class="hq-exp-level">Lv.${lv.level}</span></div>`
    +`<div class="hq-exp-num">${exp.total}<small> EXP</small></div>`
    +`<div class="hq-exp-bar"><div class="hq-exp-fill" style="width:${lv.percent}%"></div></div>`
    +`<p class="hq-exp-note">次のレベルまで あと${lv.toNext} EXP（復習で「自分でできた」と +${HQ_EXP_PER_REVIEW}）</p>`;
}
function hqReviewCardHtml(childId,today){
  const due=hqDueItems(hqLoadQueue(childId),today);
  const w=hqWords(childId);
  if(!due.length){
    return`<div class="hq-review-head"><span class="hq-card-label">📚 今日の復習</span></div>`
      +`<p class="hq-review-empty">一問一答で間違えた問題が、<br>明日からここに出てくるよ。</p>`;
  }
  const chips=due.map(it=>`<span class="hq-chip">${hqEsc(it.subject||'復習')}</span>`).join('');
  return`<div class="hq-review-head"><span class="hq-card-label">📚 今日の復習 おすすめ${due.length}問</span></div>`
    +`<p class="hq-review-sub">${w.reviewSub}</p>`
    +`<div class="hq-chips">${chips}</div>`
    +`<button type="button" class="hq-review-btn" data-hq="review">復習へ →</button>`;
}
function renderHomeQuest(){
  const box=document.querySelector('#homeQuest');
  if(!box)return;
  const w=hqWords(current);
  box.className='home-quest'+(current==='sakuya'?' hq-sakuya':'');
  box.innerHTML=
    // 長男側は既存テーマのSUエンブレム＋金の細線を頭に置く（update75）
    (current!=='sakuya'&&typeof championEmblemLineHTML==='function'?championEmblemLineHTML():'')
    +(typeof hq2CheerHtml==='function'?hq2CheerHtml(current):'')
    +`<button type="button" class="hq-timer-btn" data-hq="timer">`
    +`<span class="hq-timer-btn-main">⏱ ${w.timerBtn}</span>`
    +`<span class="hq-timer-btn-sub">${w.timerSub}</span></button>`
    +`<div class="hq-grid">`
    +`<section class="hq-card hq-review-card">${hqReviewCardHtml(current,PLAN_DATE)}</section>`
    +`<section class="hq-card hq-exp-card">${hqExpHtml(current)}</section>`
    +`</div>`
    +`<section class="hq-card hq-streak-card">${hqStreakHtml(current,PLAN_DATE)}</section>`
    +(typeof hq2GoalCardHtml==='function'
      ?`<section class="hq-card hq2-goal-card">${hq2GoalCardHtml(current,PLAN_DATE)}</section>`:'');
}
// ---- オーバーレイ（復習セッション／タイマー） ----
let hqSession=null;   // {items:[],pos:0,results:[]}
let hqTimer=null;     // {remainMs,endAt,intervalId,running}
function hqOverlay(){
  return document.querySelector('#hqOverlay');
}
function hqOpenOverlay(html){
  const ov=hqOverlay();
  if(!ov)return;
  ov.className='hq-overlay'+(current==='sakuya'?' hq-sakuya':'');
  ov.innerHTML=`<div class="hq-sheet" role="document">${html}</div>`;
}
function hqCloseOverlay(){
  const ov=hqOverlay();
  if(ov){ov.className='hq-overlay hidden';ov.innerHTML='';}
  hqSession=null;
  if(hqTimer&&hqTimer.intervalId)clearInterval(hqTimer.intervalId);
  hqTimer=null;
}
function hqStartReview(){
  const due=hqDueItems(hqLoadQueue(current),PLAN_DATE);
  if(!due.length){renderHomeQuest();return;}
  hqSession={items:due,pos:0,expGained:0,graduated:0};
  hqShowReviewQuestion();
}
function hqShowReviewQuestion(){
  const s=hqSession;
  const it=s.items[s.pos];
  const dots=s.items.map((_,i)=>`<span class="hq-dot${i<s.pos?' done':i===s.pos?' now':''}"></span>`).join('');
  hqOpenOverlay(
    `<div class="hq-sheet-head"><span class="hq-card-label">📚 今日の復習 ${s.pos+1} / ${s.items.length}${hqTimer&&hqTimer.running?'　⏱ <span id="hqTimerNum"></span>':''}</span>`
    +`<button type="button" class="hq-close" data-hq="close" aria-label="閉じる">✕</button></div>`
    +`<div class="hq-dots">${dots}</div>`
    +`<p class="hq-q-subject">${hqEsc(it.subject||'復習')}</p>`
    +`<p class="hq-q">${hqEsc(it.q)}</p>`
    +`<div id="hqAnswer" class="hq-answer hidden"><small>答え</small><p>${hqEsc(it.a)}</p></div>`
    +`<div id="hqReviewActions">`
    +`<button type="button" class="hq-main-btn" data-hq="reveal">答えを見る</button>`
    +`</div>`);
}
function hqRevealAnswer(){
  const ans=document.querySelector('#hqAnswer');
  const act=document.querySelector('#hqReviewActions');
  if(ans)ans.classList.remove('hidden');
  if(act)act.innerHTML=
    `<button type="button" class="hq-main-btn" data-hq="ok">自分でできた ✓</button>`
    +`<button type="button" class="hq-sub-btn" data-hq="ng">もう一度確認する</button>`
    +`<p class="hq-sheet-note">「もう一度確認する」を選ぶと、<br>明日また出てくるよ。</p>`;
}
function hqJudgeReview(ok){
  const s=hqSession;
  if(!s)return;
  const it=s.items[s.pos];
  const res=hqApplyReview(hqLoadQueue(current),it.id,ok,PLAN_DATE);
  hqSaveJson('stepup-review-queue-'+current,res.queue);
  if(res.graduated)s.graduated++;
  let expNote='';
  if(ok){
    const award=hqAwardExp(current,HQ_EXP_PER_REVIEW,PLAN_DATE);
    s.expGained+=award.gained;
    expNote=award.gained>0
      ?`<p class="hq-exp-gain">${hqWords(current).expIcon} 育成EXP +${award.gained}</p>`
      :`<p class="hq-exp-gain">今日のEXPは上限まで集まったよ。<br>すごい！</p>`;
  }
  hqMarkStreak(current,'done',PLAN_DATE);
  s.pos++;
  if(s.pos<s.items.length){
    hqShowReviewQuestion();
    const act=document.querySelector('#hqReviewActions');
    if(act&&expNote)act.insertAdjacentHTML('beforeend',expNote);
    return;
  }
  const gradNote=s.graduated>0?`<p class="hq-sheet-note">🎓 ${s.graduated}問が卒業！<br>身についたね。</p>`:'';
  const expTotal=s.expGained>0?`<p class="hq-exp-gain">${hqWords(current).expIcon} 育成EXP 合計 +${s.expGained}</p>`:'';
  hqSession=null;
  hqOpenOverlay(
    `<div class="hq-celebrate"><span class="hq-big-stamp">✓</span>`
    +`<h3>今日の復習、できたね</h3>`
    +`<p class="hq-sheet-note">取り組んだこと自体が一歩。<br>おつかれさま。</p>`
    +`${expTotal}${gradNote}`
    +`<button type="button" class="hq-main-btn" data-hq="close">ホームへ戻る</button></div>`);
  renderHomeQuest();
}
// ---- 5分着火タイマー ----
function hqTimerText(ms){
  const sec=Math.max(0,Math.ceil(ms/1000));
  return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
}
function hqStartTimer(){
  // update95: 押したら選ぶ画面を挟まず、そのまま問題へ。
  // 復習キューがあればその場で開始（タイマーは並行して動く）。
  // なければ一問一答ページへ直接移動し、タイマーは終了時刻を保存して
  // ホームに戻ったときに終了の選択肢を出す。
  const totalMs=hqTimerSeconds(current)*1000;
  hqTimer={remainMs:totalMs,totalMs:totalMs,endAt:Date.now()+totalMs,intervalId:null,running:true};
  try{localStorage.setItem('stepup-warmup-'+current,JSON.stringify({endAt:hqTimer.endAt,minutes:hqWords(current).timerMin}))}catch(e){}
  const due=hqDueItems(hqLoadQueue(current),PLAN_DATE);
  if(due.length){
    hqSession={items:due,pos:0,expGained:0,graduated:0};
    hqShowReviewQuestion();
    hqTimerTick();
    hqTimer.intervalId=setInterval(hqTimerTick,200);
    return;
  }
  // ウォームアップはミッションへの入り口（2026-12-16 本人の指示）。
  // 復習キューがなければ、壱凰は入試対策ページ、朔埜は課題テスト対策へ直接入る。
  const page=current==='iori'?'study/iori.html':'study/sakuya.html#kadai';
  window.location.href=page;
}
function hqCheckWarmupReturn(){
  // 一問一答から戻ってきたとき、タイマーが終わっていれば選択肢を出す
  let saved=null;
  try{saved=JSON.parse(localStorage.getItem('stepup-warmup-'+current)||'null')}catch(e){}
  if(!saved||!saved.endAt)return;
  if(Date.now()<saved.endAt)return;
  try{localStorage.removeItem('stepup-warmup-'+current)}catch(e){}
  hqFinishTimer();
}
function hqTimerTick(){
  if(!hqTimer||!hqTimer.running)return;
  hqTimer.remainMs=hqTimer.endAt-Date.now();
  const num=document.querySelector('#hqTimerNum');
  const ring=document.querySelector('#hqRingFill');
  if(num)num.textContent=hqTimerText(hqTimer.remainMs);
  if(ring){
    const c=2*Math.PI*88;
    const ratio=Math.max(0,Math.min(1,hqTimer.remainMs/(hqTimer.totalMs||300000)));
    ring.style.strokeDasharray=String(c);
    ring.style.strokeDashoffset=String(c*(1-ratio));
  }
  if(hqTimer.remainMs<=0)hqFinishTimer();
}
function hqPauseTimer(){
  if(!hqTimer)return;
  const btn=document.querySelector('#hqPauseBtn');
  if(hqTimer.running){
    hqTimer.running=false;
    hqTimer.remainMs=Math.max(0,hqTimer.endAt-Date.now());
    if(btn)btn.textContent='再開する';
  }else{
    hqTimer.running=true;
    hqTimer.endAt=Date.now()+hqTimer.remainMs;
    if(btn)btn.textContent='一時停止';
  }
}
function hqFinishTimer(){
  if(hqTimer&&hqTimer.intervalId)clearInterval(hqTimer.intervalId);
  hqTimer=null;
  try{localStorage.removeItem('stepup-warmup-'+current)}catch(e){}
  hqMarkStreak(current,'done',PLAN_DATE);
  const w=hqWords(current);
  hqOpenOverlay(
    `<div class="hq-celebrate"><span class="hq-big-stamp">✓</span>`
    +`<h3>${w.timerDone}</h3>`
    +`<p class="hq-sheet-note">${w.timerMin}分、やり切った。<br>次は自分で選ぼう。</p>`
    +`<button type="button" class="hq-main-btn" data-hq="timer-continue">もう${w.timerMin}分続ける</button>`
    +`<button type="button" class="hq-sub-btn" data-hq="close">ここまでできた</button>`
    +`<button type="button" class="hq-sub-btn" data-hq="rest-close">休息する</button></div>`);
  renderHomeQuest();
}
function hqUseRest(){
  hqMarkStreak(current,'rest',PLAN_DATE);
  renderHomeQuest();
}
// ボタン操作は委譲で受ける（再描画のたびに付け直さない）
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('click',e=>{
    const btn=e.target&&e.target.closest?e.target.closest('[data-hq]'):null;
    if(!btn)return;
    const action=btn.getAttribute('data-hq');
    if(action==='timer')hqStartTimer();
    else if(action==='timer-continue'){
      const totalMs=hqTimerSeconds(current)*1000;
      hqTimer={remainMs:totalMs,totalMs:totalMs,endAt:Date.now()+totalMs,intervalId:null,running:true};
      try{localStorage.setItem('stepup-warmup-'+current,JSON.stringify({endAt:hqTimer.endAt,minutes:hqWords(current).timerMin}))}catch(e){}
      if(hqSession){hqShowReviewQuestion();hqTimerTick();hqTimer.intervalId=setInterval(hqTimerTick,200);}
      else hqStartTimer();
    }
    else if(action==='review')hqStartReview();
    else if(action==='reveal')hqRevealAnswer();
    else if(action==='ok')hqJudgeReview(true);
    else if(action==='ng')hqJudgeReview(false);
    else if(action==='pause')hqPauseTimer();
    else if(action==='rest')hqUseRest();
    else if(action==='rest-close'){hqUseRest();hqCloseOverlay();}
    else if(action==='close'){try{localStorage.removeItem('stepup-warmup-'+current)}catch(e){}hqCloseOverlay();}
  });
}
// 同期で他端末の復習・EXP・ストリークが届いたらホーム表示に反映する。
// （stepup-sync.js は同一タブ内で書き換えるため storage イベントは発火しない。
//   成長タブと同じく3秒点検を併用。オーバーレイ表示中は触らない。）
let hqLastRaw=null;
function hqRefreshIfChanged(){
  const screen=document.querySelector('#mission');
  if(!screen||!screen.classList.contains('active'))return false;
  const ov=hqOverlay();
  if(ov&&!ov.classList.contains('hidden'))return false;
  let raw=null;
  try{
    raw=['stepup-review-queue-','stepup-exp-','stepup-streak-','stepup-cheer-','stepup-goal-']
      .map(p=>localStorage.getItem(p+current)||'').join('|')
      +'|'+Math.floor(Date.now()/60000);
  }catch(e){return false;}
  const key=current+'|'+raw;
  if(key===hqLastRaw)return false;
  hqLastRaw=key;
  renderHomeQuest();
  return true;
}
if(typeof window!=='undefined'&&window.addEventListener){
  window.addEventListener('storage',e=>{
    if(e.key&&/stepup-(review-queue|exp|streak|cheer|goal)-/.test(e.key))hqRefreshIfChanged();
  });
  setInterval(()=>{hqRefreshIfChanged();const sc=document.querySelector('#mission');const ov=hqOverlay();if(sc&&sc.classList.contains('active')&&(!ov||ov.classList.contains('hidden')))hqCheckWarmupReturn();},3000);
  window.HomeQuest={hqAddDays,hqLoadQueue,hqDueItems,hqApplyReview,hqLoadExp,hqAwardExp,
    hqExpLevel,hqLoadStreak,hqMarkStreak,hqWeekDates,hqTimerText,renderHomeQuest,hqRefreshIfChanged};
}
// ==== HOME QUEST END ====


// ==== HOME QUEST 2 START (update78: 応援メッセージ・1行日報＋SOS・
// カウントダウン仕分け・ご褒美プレビュー) ====
// 五者会議ロードマップ第2弾。設計ルールは第1弾と同じ:
// - コイン（お金）と育成EXPは別通貨。SOS・日報に報酬は付けない。
// - 罰・没収・賭け・赤い×・否定語・兄弟順位は出さない。
// - 説明文は句読点のあとで改行する（本人の指示）。
// データ: stepup-cheer-{childId} / stepup-diary-{childId} /
//   stepup-sos-{childId} / stepup-goal-{childId}
//   （stepup- 接頭辞なので stepup-sync.js の同期に乗る）。
const HQ2_CHEER_PRESETS=['今日も一歩ずつ進もう','今日も応援してるよ','ナイスチャレンジ！',
  '自分のペースで大丈夫','休むのも大事だよ'];
const HQ2_DIARY_STAMPS=['苦手な問題に挑戦した','自分で勉強を始めた','質問できた'];
const HQ2_SOS_KINDS=['問題を教えてほしい','計画を調整したい','疲れている・話したい'];
const HQ2_PRIORITIES=[
  {key:'first',label:'優先して取り組む'},
  {key:'later',label:'あとで取り組む'},
  {key:'someday',label:'時間があれば挑戦'}];
const HQ2_EXAM_DATE='2027-01-13'; // 長男の入試日
// ご褒美の解放条件（study/rewards_{childId}.html の ITEMS から
// しきい値と名前だけを取り込んだもの。画像や全詳細はご褒美ページ側が正本）。
const HQ2_REWARD_ITEMS={
  iori:[[0,'ALBION FC'],[10,'VORNA FC'],[25,'RIVERA SC'],[45,'CELTIS FC'],[75,'LUNARIA FC'],
    [105,'BLAZEN FC'],[135,'CASTELLO FC'],[175,'DRAGORA FC'],[215,'MARIS FC'],[260,'CRUX FC'],
    [305,'ALPINA FC'],[350,'VERDANT FC'],[400,'SOLARIA FC'],[455,'LEONIS FC'],[515,'AQUILA FC'],
    [580,'VOLTEX FC'],[650,'NOCTIS FC'],[720,'FORTIS FC'],[790,'AZURE FC'],[860,'SILVAN FC'],
    [930,'IGNIS FC'],[1000,'PEGASUS FC'],[1068,'REGALIS FC'],[1138,'ROSA FC'],[1210,'FARO FC'],
    [1283,'LUPUS FC'],[1358,'MONTIS FC'],[1435,'VENTUS FC'],[1514,'SPARTA FC'],[1595,'CIGNO FC'],
    [1677,'VITIS FC'],[1761,'FLEUR FC'],[1847,'GLACIA FC'],[1935,'TORO FC'],[2025,'PONTE FC'],
    [2116,'VALOR FC'],[2209,'EMERIS FC'],[2304,'STELLA FC'],[2401,'FALCONIS FC'],[2500,'IMPERIA FC']],
  sakuya:[[0,'🦉','フクロウ君'],[50,'🐣','ひよこ'],[120,'🐦','すずめ'],[220,'🦜','いんこ'],
    [350,'🐧','ぺんぎん'],[500,'🕊️','はと'],[700,'🦢','はくちょう'],[950,'🦩','ふらみんご'],
    [1250,'🦚','くじゃく'],[1600,'🦅','わし'],[2000,'🦉','みみずく長老'],[2500,'🦉','金のフクロウ王']]
};
function hq2ChildName(childId){return childId==='sakuya'?'朔埜':'壱凰';}
function hq2DaysUntil(today,dateStr){
  const a=String(today).split('-').map(Number),b=String(dateStr).split('-').map(Number);
  if(a.length!==3||b.length!==3||a.some(isNaN)||b.some(isNaN))return null;
  return Math.round((Date.UTC(b[0],b[1]-1,b[2])-Date.UTC(a[0],a[1]-1,a[2]))/86400000);
}
// ---- 応援メッセージ ----
function hq2LoadCheer(childId){
  const v=hqLoadJson('stepup-cheer-'+childId,[]);
  if(!Array.isArray(v))return[];
  return v.filter(it=>it&&typeof it.id==='string'&&typeof it.text==='string'&&typeof it.showAt==='string')
    .map(it=>({id:it.id,text:it.text,showAt:it.showAt,createdAt:it.createdAt||'',
      dismissed:it.dismissed===true}));
}
// 表示時刻を過ぎていて未読（閉じていない）ものの中で一番新しい1件。
function hq2VisibleCheer(list,nowMs){
  const ready=list.filter(it=>!it.dismissed&&Date.parse(it.showAt)<=nowMs);
  if(!ready.length)return null;
  return ready.sort((x,y)=>Date.parse(y.showAt)-Date.parse(x.showAt))[0];
}
function hq2CheerHtml(childId){
  const it=hq2VisibleCheer(hq2LoadCheer(childId),Date.now());
  if(!it)return'';
  const from=childId==='sakuya'?'🦉 フクロウコーチ（お母さんより）':'お母さんより';
  return`<div class="hq2-cheer" role="status">`
    +`<span class="hq2-cheer-from">${from}</span>`
    +`<span class="hq2-cheer-text">${hqEsc(it.text)}</span>`
    +`<button type="button" class="hq2-cheer-close" data-hq2="cheer-close" data-id="${hqEsc(it.id)}" aria-label="閉じる">✕</button></div>`;
}
function hq2DismissCheer(childId,id){
  const list=hq2LoadCheer(childId).map(it=>it.id===id?Object.assign({},it,{dismissed:true}):it);
  hqSaveJson('stepup-cheer-'+childId,list);
}
// ---- 1行日報 ----
function hq2LoadDiary(childId){
  const v=hqLoadJson('stepup-diary-'+childId,[]);
  if(!Array.isArray(v))return[];
  return v.filter(it=>it&&typeof it.date==='string'&&typeof it.stamp==='string')
    .map(it=>({date:it.date,stamp:it.stamp,note:typeof it.note==='string'?it.note:''}));
}
function hq2DiaryToday(list,today){
  return list.filter(it=>it.date===today)[0]||null;
}
function hq2SaveDiary(childId,entry){
  const list=hq2LoadDiary(childId).filter(it=>it.date!==entry.date);
  list.push(entry);
  list.sort((x,y)=>x.date<y.date?-1:1);
  hqSaveJson('stepup-diary-'+childId,list.slice(-120));
  return list;
}
// ---- SOS ----
function hq2LoadSos(childId){
  const v=hqLoadJson('stepup-sos-'+childId,[]);
  if(!Array.isArray(v))return[];
  return v.filter(it=>it&&typeof it.id==='string'&&typeof it.kind==='string')
    .map(it=>({id:it.id,date:it.date||'',kind:it.kind,
      note:typeof it.note==='string'?it.note:'',read:it.read===true}));
}
function hq2UnreadSos(list){return list.filter(it=>!it.read);}
function hq2MarkSosRead(childId,id){
  const list=hq2LoadSos(childId).map(it=>it.id===id?Object.assign({},it,{read:true}):it);
  hqSaveJson('stepup-sos-'+childId,list);
}
// ---- 目標（次男）／カウントダウン（長男） ----
function hq2LoadGoal(childId){
  const v=hqLoadJson('stepup-goal-'+childId,null);
  if(v&&typeof v==='object'&&typeof v.label==='string'&&typeof v.date==='string')return v;
  return{label:'',date:''};
}
// ---- 3回チャレンジ集計 ----
// キーは stepup-ichimon-rounds-{ページ名} で子ども別ではないため、
// ページ名の chu3 / chu1 で長男・次男に振り分ける。
function hq2RoundsFromEntries(entries,childId){
  const prefix=childId==='sakuya'?'ichimon_chu1_':'ichimon_chu3_';
  const pages=[];
  (entries||[]).forEach(e=>{
    if(!e||typeof e.key!=='string')return;
    const name=e.key.replace('stepup-ichimon-rounds-','');
    if(name.indexOf(prefix)!==0)return;
    let v=null;
    try{v=typeof e.value==='string'?JSON.parse(e.value):e.value;}catch(err){}
    const count=(v&&typeof v.count==='number'&&v.count>0)?Math.floor(v.count):0;
    if(count>0)pages.push({page:name,count:count});
  });
  pages.sort((x,y)=>y.count-x.count||(x.page<y.page?-1:1));
  return{pages:pages,
    achievedPages:pages.filter(p=>p.count>=3).length,
    totalRounds:pages.reduce((s,p)=>s+p.count,0)};
}
function hq2RoundsStats(childId){
  const entries=[];
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(k&&k.indexOf('stepup-ichimon-rounds-')===0)entries.push({key:k,value:localStorage.getItem(k)});
    }
  }catch(e){}
  return hq2RoundsFromEntries(entries,childId);
}
const HQ2_PAGE_LABELS={
  ichimon_chu1_english:'英語｜三単現のs',
  ichimon_chu1_math:'数学｜方程式',
  ichimon_chu1_science:'理科｜状態変化と密度',
  ichimon_chu1_science_03:'理科｜溶解度と再結晶',
  ichimon_chu1_social_geo:'社会｜地理（アジア・ヨーロッパ・アフリカ）',
  ichimon_chu1_social_heian:'社会｜歴史（平安時代）',
  ichimon_chu1_vocab:'英語｜英単語・熟語',
  ichimon_chu3_art:'美術｜鑑賞・色彩・デザイン',
  ichimon_chu3_english:'英語｜分詞と関係代名詞',
  ichimon_chu3_finals_art:'美術｜期末テスト範囲',
  ichimon_chu3_finals_english:'英語｜期末テスト範囲',
  ichimon_chu3_finals_gika:'技術・家庭｜期末テスト範囲',
  ichimon_chu3_finals_hoken:'保健体育｜期末テスト範囲',
  ichimon_chu3_finals_japanese:'国語｜期末テスト範囲',
  ichimon_chu3_finals_math:'数学｜期末テスト範囲（関数・相似）',
  ichimon_chu3_finals_music:'音楽｜期末テスト範囲',
  ichimon_chu3_finals_science:'理科｜期末テスト範囲（力・運動・エネルギー）',
  ichimon_chu3_finals_social:'社会｜期末テスト範囲（公民）',
  ichimon_chu3_gika:'技術・家庭｜情報の技術・消費生活',
  ichimon_chu3_hoken:'保健体育｜保健分野',
  ichimon_chu3_japanese:'国語｜文法と敬語',
  ichimon_chu3_math:'数学｜相似な図形',
  ichimon_chu3_music:'音楽｜楽典と鑑賞',
  ichimon_chu3_nyushi_japanese_grammar:'国語｜入試対策（文法）',
  ichimon_chu3_science:'理科｜運動とエネルギー',
  ichimon_chu3_shindan_english_grammar:'英語｜学習の診断対策（文法）',
  ichimon_chu3_shindan_japanese_kanbun:'国語｜学習の診断対策（漢文）',
  ichimon_chu3_shindan_science:'理科｜学習の診断対策',
  ichimon_chu3_shindan_social_geo:'社会｜学習の診断対策（地理）',
  ichimon_chu3_social:'社会｜戦後の日本と政治'
};
function hq2PageLabel(page){
  return HQ2_PAGE_LABELS[page]||page.replace(/^ichimon_chu[13]_/,'').replace(/_/g,' ');
}
// ---- ご褒美プレビュー ----
function hq2NextReward(childId,total){
  const items=HQ2_REWARD_ITEMS[childId]||[];
  let got=0,prev=0,next=null;
  items.forEach(it=>{
    const c=it[0],name=it[it.length-1],emoji=it.length>2?it[1]:'';
    if(total>=c){got++;prev=c;}
    else if(!next){next={coins:c,name:name,emoji:emoji};}
  });
  if(!next)return{got:got,itemCount:items.length,next:null,remain:0,percent:100};
  const span=Math.max(1,next.coins-prev);
  return{got:got,itemCount:items.length,next:next,remain:next.coins-total,
    percent:Math.min(100,Math.max(0,Math.round((total-prev)/span*100)))};
}
function hq2CashoutMonthYen(childId,ym){
  const month=ym||PLAN_DATE.slice(0,7);
  return loadGrowthCoins(childId).cashouts
    .filter(e=>e.date.indexOf(month)===0)
    .reduce((s,e)=>s+e.yen,0);
}
// ---- ホーム：目標・仕分け・3回チャレンジカード ----
function hq2GoalHeadHtml(childId,today){
  if(childId!=='sakuya'){
    const days=hq2DaysUntil(today,HQ2_EXAM_DATE);
    const sub=days===null?''
      :days>0?`入試は1月13日（水）。<br>あと${days}日だよ。`
      :days===0?'入試は今日だよ。<br>自分のペースでいこう。'
      :'入試、おつかれさま。<br>よく頑張ったね。';
    return`<div class="hq2-goal-head"><span class="hq-card-label">🎯 今日の合格への一歩</span>`
      +`<span class="hq2-goal-sub">${sub}</span></div>`;
  }
  const goal=hq2LoadGoal(childId);
  const days=goal.date?hq2DaysUntil(today,goal.date):null;
  const sub=goal.label
    ?`${hqEsc(goal.label)}${days!==null&&days>=0?`まで、<br>あと${days}日だよ。`:''}`
    :'目標を決めると、<br>ここにカウントダウンが出るよ。';
  return`<div class="hq2-goal-head"><span class="hq-card-label">🎯 次の目標</span>`
    +`<span class="hq2-goal-sub">${sub}</span>`
    +`<button type="button" class="hq2-mini-btn" data-hq2="goal-edit">目標を決める</button></div>`;
}
function hq2SortListHtml(childId,today){
  const queue=hqLoadQueue(childId).slice()
    .sort((x,y)=>x.nextDate<y.nextDate?-1:x.nextDate>y.nextDate?1:0).slice(0,6);
  if(!queue.length){
    return`<p class="hq2-note">仕分けする問題は、<br>まだないよ。</p>`;
  }
  const rows=queue.map(it=>{
    const q=it.q.length>42?it.q.slice(0,42)+'…':it.q;
    const btns=HQ2_PRIORITIES.map(p=>
      `<button type="button" class="hq2-prio-btn${it.priority===p.key?' active':''}" `
      +`data-hq2="prio" data-id="${hqEsc(it.id)}" data-p="${p.key}">${p.label}</button>`).join('');
    return`<div class="hq2-sort-row"><div class="hq2-sort-q">`
      +`<span class="hq-chip">${hqEsc(it.subject||'復習')}</span><span>${hqEsc(q)}</span></div>`
      +`<div class="hq2-prio-btns">${btns}</div></div>`;
  }).join('');
  return`<p class="hq2-note">問題の順番は、<br>自分で決めていいよ。</p>${rows}`;
}
let hq2RoundsOpen=false;
function hq2RoundsHtml(childId){
  const st=hq2RoundsStats(childId);
  if(!st.pages.length){
    return`<div class="hq2-rounds"><span class="hq-card-label">🔁 3回チャレンジ</span>`
      +`<p class="hq2-note">一問一答を1周すると、<br>ここに丸が増えていくよ。</p></div>`;
  }
  const rows=hq2RoundsOpen?st.pages.map(p=>{
    const dots=[1,2,3].map(i=>`<span class="hq2-round-dot${p.count>=i?' filled':''}"></span>`).join('');
    return`<div class="hq2-round-row"><a class="hq2-round-page" href="study/${hqEsc(p.page)}.html">${hqEsc(hq2PageLabel(p.page))} ›</a>`
      +`<span class="hq2-round-dots">${dots}</span><span>${p.count}回</span></div>`;
  }).join(''):'';
  return`<div class="hq2-rounds"><span class="hq-card-label">🔁 3回チャレンジ</span>`
    +`<p class="hq2-rounds-sum">3回できたページ <strong>${st.achievedPages}ページ</strong>`
    +`　全部で <strong>${st.totalRounds}回</strong> 挑戦したよ。</p>`
    +`<button type="button" class="hq2-mini-btn" data-hq2="rounds-toggle">`
    +(hq2RoundsOpen?'閉じる':`できたページを見る（${st.pages.length}ページ）`)
    +`</button>${rows}</div>`;
}
function hq2GoalCardHtml(childId,today){
  return hq2GoalHeadHtml(childId,today)
    +`<div class="hq2-sort"><span class="hq-card-label">🗂 問題の仕分け</span>${hq2SortListHtml(childId,today)}</div>`
    +hq2RoundsHtml(childId);
}
// ---- 成長タブ：日報・SOS・ご褒美プレビュー・お母さん用 ----
let hq2DiaryStamp='',hq2DiaryEditing=false,hq2SosKind='',hq2SosMsg='',hq2DiaryMsg='';
function hq2DiaryHtml(childId,today){
  const head=childId==='sakuya'?'今日のハイライト':'今日のStep Up';
  const entry=hq2DiaryToday(hq2LoadDiary(childId),today);
  if(entry&&!hq2DiaryEditing){
    return`<span class="hq-card-label">✏️ ${head}</span>`
      +`<p class="hq2-diary-done">「${hqEsc(entry.stamp)}」</p>`
      +(entry.note?`<p class="hq2-note">${hqEsc(entry.note)}</p>`:'')
      +`<p class="hq2-note">今日の記録は、<br>もう残せたよ。</p>`
      +`<button type="button" class="hq2-mini-btn" data-hq2="diary-edit">書き直す</button>`;
  }
  const chips=HQ2_DIARY_STAMPS.map(s=>
    `<button type="button" class="hq2-choice${hq2DiaryStamp===s?' active':''}" `
    +`data-hq2="diary-stamp" data-v="${hqEsc(s)}">${hqEsc(s)}</button>`).join('');
  return`<span class="hq-card-label">✏️ ${head}</span>`
    +`<p class="hq2-note">今日できたことを、<br>一つ選んでみよう。</p>`
    +`<div class="hq2-choices">${chips}</div>`
    +`<input type="text" id="hq2DiaryNote" class="hq2-input" maxlength="80" `
    +`placeholder="ひとこと（書かなくても大丈夫）" value="${entry?hqEsc(entry.note):''}">`
    +(hq2DiaryMsg?`<p class="hq2-msg">${hqEsc(hq2DiaryMsg)}</p>`:'')
    +`<button type="button" class="hq2-main-btn" data-hq2="diary-save">記録する</button>`;
}
function hq2SosHtml(childId){
  const chips=HQ2_SOS_KINDS.map(s=>
    `<button type="button" class="hq2-choice${hq2SosKind===s?' active':''}" `
    +`data-hq2="sos-kind" data-v="${hqEsc(s)}">${hqEsc(s)}</button>`).join('');
  return`<span class="hq-card-label">💬 ちょっと相談したい</span>`
    +`<p class="hq2-note">困ったときは、<br>お母さんに知らせよう。</p>`
    +`<div class="hq2-choices">${chips}</div>`
    +`<input type="text" id="hq2SosNote" class="hq2-input" maxlength="80" `
    +`placeholder="ひとこと（書かなくても大丈夫）">`
    +(hq2SosMsg?`<p class="hq2-msg">${hq2SosMsg}</p>`:'')
    +`<button type="button" class="hq2-main-btn" data-hq2="sos-send">AIに送る</button>`;
}
function hq2RewardPreviewHtml(childId){
  const coins=growthCoinsStats(childId);
  const next=hq2NextReward(childId,coins.total);
  const exp=hqLoadExp(childId),lv=hqExpLevel(exp.total);
  const w=hqWords(childId);
  const monthYen=hq2CashoutMonthYen(childId);
  const frame=Math.max(0,1000-monthYen);
  const collectionHead=childId==='sakuya'?'コレクション':'次に楽しみにしていること';
  const nextHtml=next.next
    ?`<p class="hq2-reward-next">${next.next.emoji?hqEsc(next.next.emoji)+' ':''}`
      +`次は「${hqEsc(next.next.name)}」</p>`
      +`<p class="hq2-note">あと <strong>${next.remain}コイン</strong> で、<br>解放されるよ。</p>`
      +`<div class="hq2-bar"><div class="hq2-bar-fill coin" style="width:${next.percent}%"></div></div>`
    :`<p class="hq2-reward-next">全部解放したよ！</p>`
      +`<p class="hq2-note">すごいね。<br>よく集めたね。</p>`;
  return`<div class="hq2-preview-grid">`
    +`<section class="hq2-preview-panel">`
    +`<span class="hq-card-label">🎁 ${collectionHead}</span>`
    +`<p class="hq2-note">集めたご褒美は、<br>${next.got} / ${next.itemCount} 個だよ。</p>`
    +nextHtml
    +`<p class="hq2-exp-mini">${w.expIcon} 育成EXP <strong>${exp.total}</strong>（Lv.${lv.level}）`
    +`<br>次のレベルまで、あと${lv.toNext} EXPだよ。</p>`
    +`<p class="hq2-note">EXPはお金に交換できないよ。<br>育てるためのポイントだよ。</p>`
    +`</section>`
    +`<section class="hq2-preview-panel">`
    +`<span class="hq-card-label">🪙 コイン交換（現金）</span>`
    +`<p class="hq2-note">保有コインは、<br><strong>${coins.total.toLocaleString()}コイン</strong> だよ。</p>`
    +`<p class="hq2-note">換金できる残高は、<br><strong>${coins.balance.toLocaleString()}コイン → ${coins.yen.toLocaleString()}円</strong> だよ。</p>`
    +`<p class="hq2-note">今月の換金は、<br><strong>${monthYen.toLocaleString()}円 / 上限1,000円</strong> だよ。</p>`
    +`<div class="hq2-bar"><div class="hq2-bar-fill cash" style="width:${Math.min(100,monthYen/10)}%"></div></div>`
    +`<p class="hq2-note">今月の残り枠は、<br><strong>${frame.toLocaleString()}円</strong> だよ。</p>`
    +`<a class="hq2-link-btn" href="study/rewards_${childId}.html">🎁 ご褒美ページを開く</a>`
    +`<p class="hq2-note">コインが没収されることはないよ。<br>ランダム抽選もないよ。</p>`
    +`</section></div>`;
}
function hq2SosListHtml(childId,showChildName){
  const list=hq2LoadSos(childId).slice().reverse();
  if(!list.length)return'';
  return list.slice(0,6).map(it=>
    `<div class="hq2-sos-row${it.read?' read':' unread'}">`
    +(it.read?'':'<span class="hq2-sos-badge">未読</span>')
    +`<span>${showChildName?hq2ChildName(childId)+'：':''}${hqEsc(it.kind)}`
    +(it.note?`（${hqEsc(it.note)}）`:'')+`</span>`
    +(it.read?'':`<button type="button" class="hq2-mini-btn" data-hq2="sos-read" `
      +`data-child="${childId}" data-id="${hqEsc(it.id)}">既読にする</button>`)
    +`</div>`).join('');
}
function hq2MomHtml(childId){
  const unread=hq2UnreadSos(hq2LoadSos(childId)).length;
  return`<span class="hq-card-label">お母さん用</span>`
    +(unread?`<p class="hq2-msg">相談が ${unread} 件、<br>届いているよ。</p>`:'')
    +hq2SosListHtml(childId,false)
    +`<button type="button" class="hq2-mini-btn" data-hq2="cheer-open">応援メッセージを仕込む</button>`;
}
function renderGrowthQuest2(){
  const diary=document.querySelector('#growthDiary');
  const sos=document.querySelector('#growthSos');
  const preview=document.querySelector('#growthRewardPreview');
  const mom=document.querySelector('#growthMom');
  if(diary)diary.innerHTML=hq2DiaryHtml(current,PLAN_DATE);
  if(sos)sos.innerHTML=hq2SosHtml(current);
  if(preview)preview.innerHTML=hq2RewardPreviewHtml(current);
  if(mom)mom.innerHTML=hq2MomHtml(current);
}
function renderFamilySos(){
  const box=document.querySelector('#familySos');
  if(!box)return;
  const unread=hq2UnreadSos(hq2LoadSos('iori')).length+hq2UnreadSos(hq2LoadSos('sakuya')).length;
  const html=hq2SosListHtml('iori',true)+hq2SosListHtml('sakuya',true);
  box.innerHTML=(unread?`<p class="hq2-msg">未読の相談が ${unread} 件あるよ。</p>`:'')
    +(html||'<p class="hq2-note">相談はまだ届いていないよ。</p>');
}
// ---- お母さん用：応援メッセージ入力モーダル ----
let hq2CheerDraft={child:'iori',text:''};
function hq2OpenCheerModal(){
  hq2CheerDraft={child:current,text:''};
  hq2RenderCheerModal();
}
function hq2RenderCheerModal(){
  const d=hq2CheerDraft;
  const childBtns=['iori','sakuya'].map(c=>
    `<button type="button" class="hq2-choice${d.child===c?' active':''}" `
    +`data-hq2="cheer-child" data-v="${c}">${hq2ChildName(c)}</button>`).join('');
  const presets=HQ2_CHEER_PRESETS.map(s=>
    `<button type="button" class="hq2-choice${d.text===s?' active':''}" `
    +`data-hq2="cheer-preset" data-v="${hqEsc(s)}">${hqEsc(s)}</button>`).join('');
  const upcoming=hq2LoadCheer(d.child).filter(it=>!it.dismissed)
    .sort((x,y)=>Date.parse(x.showAt)-Date.parse(y.showAt));
  const listHtml=upcoming.length
    ?`<p class="hq2-note">仕込み済みのメッセージだよ。</p>`+upcoming.map(it=>{
        const dt=new Date(it.showAt);
        const when=isNaN(dt)?it.showAt:`${dt.getMonth()+1}/${dt.getDate()} ${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`;
        return`<div class="hq2-sos-row"><span>${hqEsc(when)}　${hqEsc(it.text)}</span>`
          +`<button type="button" class="hq2-mini-btn" data-hq2="cheer-delete" data-id="${hqEsc(it.id)}">消す</button></div>`;
      }).join('')
    :'';
  hqOpenOverlay(
    `<div class="hq-sheet-head"><span class="hq-card-label">💌 応援メッセージを仕込む</span>`
    +`<button type="button" class="hq-close" data-hq="close" aria-label="閉じる">✕</button></div>`
    +`<p class="hq2-note">表示する時刻になると、<br>ホームの上に出るよ。</p>`
    +`<div class="hq2-choices">${childBtns}</div>`
    +`<div class="hq2-choices">${presets}</div>`
    +`<input type="text" id="hq2CheerText" class="hq2-input" maxlength="60" `
    +`placeholder="自由に書いても大丈夫" value="${hqEsc(d.text)}">`
    +`<div class="hq2-datetime"><label>日付<input type="date" id="hq2CheerDate" class="hq2-input" value="${PLAN_DATE}"></label>`
    +`<label>時刻<input type="time" id="hq2CheerTime" class="hq2-input" value="19:00"></label></div>`
    +`<button type="button" class="hq2-main-btn" data-hq2="cheer-save">この時刻に表示する</button>`
    +listHtml);
}
function hq2SaveCheer(){
  const textEl=document.querySelector('#hq2CheerText');
  const dateEl=document.querySelector('#hq2CheerDate');
  const timeEl=document.querySelector('#hq2CheerTime');
  const text=(textEl&&textEl.value.trim())||hq2CheerDraft.text;
  if(!text)return;
  const date=(dateEl&&dateEl.value)||PLAN_DATE;
  const time=(timeEl&&timeEl.value)||'19:00';
  const showAt=new Date(`${date}T${time}:00`);
  if(isNaN(showAt))return;
  const list=hq2LoadCheer(hq2CheerDraft.child);
  list.push({id:'cheer-'+Date.now(),text:text,showAt:showAt.toISOString(),
    createdAt:new Date().toISOString(),dismissed:false});
  hqSaveJson('stepup-cheer-'+hq2CheerDraft.child,list.slice(-30));
  hq2CheerDraft.text='';
  hq2RenderCheerModal();
  renderHomeQuest();
}
// ---- 次男：目標入力モーダル ----
function hq2OpenGoalModal(){
  const goal=hq2LoadGoal(current);
  hqOpenOverlay(
    `<div class="hq-sheet-head"><span class="hq-card-label">🎯 次の目標を決める</span>`
    +`<button type="button" class="hq-close" data-hq="close" aria-label="閉じる">✕</button></div>`
    +`<p class="hq2-note">目標の日まで、<br>カウントダウンが出るよ。</p>`
    +`<input type="text" id="hq2GoalLabel" class="hq2-input" maxlength="30" `
    +`placeholder="例：1月の実力テスト" value="${hqEsc(goal.label)}">`
    +`<input type="date" id="hq2GoalDate" class="hq2-input" value="${hqEsc(goal.date)}">`
    +`<button type="button" class="hq2-main-btn" data-hq2="goal-save">この目標にする</button>`);
}
// ---- 操作（委譲） ----
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('click',e=>{
    const btn=e.target&&e.target.closest?e.target.closest('[data-hq2]'):null;
    if(!btn)return;
    const action=btn.getAttribute('data-hq2');
    if(action==='rounds-toggle'){hq2RoundsOpen=!hq2RoundsOpen;renderHomeQuest();}
    if(action==='cheer-close'){hq2DismissCheer(current,btn.getAttribute('data-id'));renderHomeQuest();}
    else if(action==='cheer-open')hq2OpenCheerModal();
    else if(action==='cheer-child'){hq2CheerDraft.child=btn.getAttribute('data-v');hq2RenderCheerModal();}
    else if(action==='cheer-preset'){hq2CheerDraft.text=btn.getAttribute('data-v');hq2RenderCheerModal();}
    else if(action==='cheer-save')hq2SaveCheer();
    else if(action==='cheer-delete'){
      const list=hq2LoadCheer(hq2CheerDraft.child)
        .filter(it=>it.id!==btn.getAttribute('data-id'));
      hqSaveJson('stepup-cheer-'+hq2CheerDraft.child,list);
      hq2RenderCheerModal();renderHomeQuest();
    }
    else if(action==='goal-edit')hq2OpenGoalModal();
    else if(action==='goal-save'){
      const labelEl=document.querySelector('#hq2GoalLabel');
      const dateEl=document.querySelector('#hq2GoalDate');
      hqSaveJson('stepup-goal-'+current,
        {label:labelEl?labelEl.value.trim():'',date:dateEl?dateEl.value:''});
      hqCloseOverlay();renderHomeQuest();
    }
    else if(action==='prio'){
      const id=btn.getAttribute('data-id'),p=btn.getAttribute('data-p');
      const queue=hqLoadQueue(current).map(it=>
        it.id===id?Object.assign({},it,{priority:it.priority===p?'':p}):it);
      hqSaveJson('stepup-review-queue-'+current,queue);
      renderHomeQuest();
    }
    else if(action==='diary-stamp'){hq2DiaryStamp=btn.getAttribute('data-v');hq2DiaryMsg='';renderGrowthQuest2();}
    else if(action==='diary-edit'){
      const entry=hq2DiaryToday(hq2LoadDiary(current),PLAN_DATE);
      hq2DiaryStamp=entry?entry.stamp:'';hq2DiaryEditing=true;renderGrowthQuest2();
    }
    else if(action==='diary-save'){
      if(!hq2DiaryStamp){hq2DiaryMsg='スタンプを一つ、<br>選んでみよう。';renderGrowthQuest2();return;}
      const noteEl=document.querySelector('#hq2DiaryNote');
      hq2SaveDiary(current,{date:PLAN_DATE,stamp:hq2DiaryStamp,
        note:noteEl?noteEl.value.trim():''});
      hq2DiaryEditing=false;hq2DiaryMsg='';
      renderGrowthQuest2();
    }
    else if(action==='sos-kind'){hq2SosKind=btn.getAttribute('data-v');hq2SosMsg='';renderGrowthQuest2();}
    else if(action==='sos-send'){
      if(!hq2SosKind){hq2SosMsg='相談の種類を、<br>選んでみよう。';renderGrowthQuest2();return;}
      const noteEl=document.querySelector('#hq2SosNote');
      const list=hq2LoadSos(current);
      list.push({id:'sos-'+Date.now(),date:PLAN_DATE,kind:hq2SosKind,
        note:noteEl?noteEl.value.trim():'',read:false});
      hqSaveJson('stepup-sos-'+current,list.slice(-30));
      hq2SosKind='';
      hq2SosMsg='AIに送ったよ。<br>安心してね。';
      renderGrowthQuest2();renderFamilySos();
    }
    else if(action==='sos-read'){
      hq2MarkSosRead(btn.getAttribute('data-child'),btn.getAttribute('data-id'));
      renderGrowthQuest2();renderFamilySos();
    }
  });
}
// 同期・時刻経過で表示を更新する（入力中は触らない）。
let hq2LastRaw=null;
function hq2RefreshIfChanged(){
  const growth=document.querySelector('#growth');
  const family=document.querySelector('#family');
  const growthActive=growth&&growth.classList.contains('active');
  const familyActive=family&&family.classList.contains('active');
  if(!growthActive&&!familyActive)return false;
  const active=document.activeElement;
  if(active&&/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName||''))return false;
  let raw=null;
  try{
    raw=['stepup-diary-','stepup-sos-','stepup-cheer-','stepup-coins-','stepup-cashout-','stepup-exp-']
      .map(p=>localStorage.getItem(p+current)||'').join('|')
      +'|'+(localStorage.getItem('stepup-sos-iori')||'')
      +'|'+(localStorage.getItem('stepup-sos-sakuya')||'');
  }catch(e){return false;}
  const key=current+'|'+raw;
  if(key===hq2LastRaw)return false;
  hq2LastRaw=key;
  if(growthActive)renderGrowthQuest2();
  if(familyActive)renderFamilySos();
  return true;
}
if(typeof window!=='undefined'&&window.addEventListener){
  window.addEventListener('storage',e=>{
    if(e.key&&/stepup-(diary|sos|cheer|goal)-/.test(e.key)){hq2RefreshIfChanged();hqRefreshIfChanged();}
  });
  setInterval(hq2RefreshIfChanged,3000);
  window.HomeQuest2={hq2DaysUntil,hq2LoadCheer,hq2VisibleCheer,hq2DismissCheer,
    hq2LoadDiary,hq2DiaryToday,hq2SaveDiary,hq2LoadSos,hq2UnreadSos,hq2MarkSosRead,
    hq2LoadGoal,hq2RoundsFromEntries,hq2RoundsStats,hq2NextReward,hq2CashoutMonthYen,
    hq2CheerHtml,hq2GoalCardHtml,hq2DiaryHtml,hq2SosHtml,hq2RewardPreviewHtml,
    renderGrowthQuest2,renderFamilySos,hq2RefreshIfChanged};
}
// ==== HOME QUEST 2 END ====

growthBack.onclick=()=>show(mission);
resetTodayBtn.onclick=()=>{if(confirm('今日のチェックとStep Up記録をリセットしますか？')){localStorage.removeItem(key());render();renderGrowth()}};


// Sprint 5: Smart daily plan builder
const plannerBack=document.querySelector('#plannerBack');
const openPlannerBtn=document.querySelector('#openPlannerBtn');
const generatePlanBtn=document.querySelector('#generatePlanBtn');
const applyPlanBtn=document.querySelector('#applyPlanBtn');
const restorePlanBtn=document.querySelector('#restorePlanBtn');
let generatedPlan=[];
function toMinutes(value){const [h,m]=value.split(':').map(Number);return h*60+m}
function asTime(total){total%=1440;return `${String(Math.floor(total/60)).padStart(2,'0')}:${String(total%60).padStart(2,'0')}`}
function priorityRank(p){return p==='urgent'?1:p==='school'?2:p==='review'?4:5}
function openPlanner(){plannerPerson.textContent=data[current].name+' / 今日の学習計画';generatedPlan=[];planPreview.innerHTML='<div class="empty-state">条件を選んで「計画を作る」を押してください。</div>';applyPlanBtn.disabled=true;setPlannerMode('manual');ensureTodayNyushiMissionInPlan();renderManualPlanList();populateManualPlanAssignmentSelect();show(plannerScreen)}
function setPlannerMode(mode){
 document.querySelector('#plannerManualSection').classList.toggle('hidden',mode!=='manual');
 document.querySelector('#plannerAiSection').classList.toggle('hidden',mode!=='ai');
 document.querySelector('#plannerModeManualBtn').classList.toggle('active',mode==='manual');
 document.querySelector('#plannerModeAiBtn').classList.toggle('active',mode==='ai');
}
document.querySelector('#plannerModeManualBtn')?.addEventListener('click',()=>{setPlannerMode('manual');renderManualPlanList();populateManualPlanAssignmentSelect()});
document.querySelector('#plannerModeAiBtn')?.addEventListener('click',()=>setPlannerMode('ai'));
openPlannerBtn.onclick=openPlanner;plannerBack.onclick=()=>show(mission);
generatePlanBtn.onclick=()=>{
 const total=Number(planMinutes.value),session=Number(sessionMinutes.value),rest=Number(breakMinutes.value);let clock=toMinutes(planStart.value);let remaining=total;
 const materials=getMaterials().filter(x=>!x.done).sort((a,b)=>priorityRank(a.priority)-priorityRank(b.priority));
 const result=[];let idx=0;
 while(remaining>0 && materials.length){
  const item=materials[idx%materials.length];const duration=Math.min(session,remaining);
  const target=(item.todayFrom&&item.todayTo)?`P${item.todayFrom}〜${item.todayTo}`:item.note||'今日の目標';
  result.push([asTime(clock),`${item.name}（${target}）`,`${duration}分`]);clock+=duration;remaining-=duration;idx++;
  if(remaining>0){clock+=rest}
  if(idx===Math.ceil(materials.length/2) && remaining>=30){clock+=45}
 }
 if(includeExercise.checked)result.push([asTime(clock),'筋トレ・運動','30分']);
 result.push([asTime(clock+(includeExercise.checked?40:0)),'丸付け・今日のStep Up','20分']);
 generatedPlan=result;
 planPreview.innerHTML=result.map((t,i)=>`<article><b>${String(i+1).padStart(2,'0')}</b><time>${t[0]}</time><span><strong>${t[1]}</strong><small>${t[2]}</small></span></article>`).join('');
 applyPlanBtn.disabled=false;
};
applyPlanBtn.onclick=()=>{if(!generatedPlan.length)return;const saved=JSON.parse(localStorage.getItem(key())||'{}');saved.customTasks=generatedPlan.slice();const mission=getTodayNyushiMission();if(mission&&!mission.done&&todayMissionPlanState(mission)!=='archived'&&!saved.customTasks.some(t=>t[3]===mission.id||t[1]===mission.title)){saved.customTasks.push(['19:00',mission.title,'40分',mission.id,{archived:false,pageStart:null,pageEnd:null,problemRange:'',memo:'',updatedAt:new Date().toISOString()}])}saved.checks={};localStorage.setItem(key(),JSON.stringify(saved));render();show(mission)};
restorePlanBtn.onclick=()=>{if(!confirm('今日の計画を初期状態に戻しますか？'))return;const saved=JSON.parse(localStorage.getItem(key())||'{}');delete saved.customTasks;saved.checks={};localStorage.setItem(key(),JSON.stringify(saved));render();show(mission)};

// Sprint 6: AI learning manager and deadline-based assignments
const assignmentsScreen=document.querySelector('#assignments');
const openAssignmentBtn=document.querySelector('#openAssignmentBtn');
const assignmentBack=document.querySelector('#assignmentBack');
const addAssignmentBtn=document.querySelector('#addAssignmentBtn');
const assignmentForm=document.querySelector('#assignmentForm');

const defaultAssignments={
 iori:[
  {id:6101,name:'数学 新研究',deadline:'2026-08-31',current:42,total:180,category:'提出期限'},
  {id:6102,name:'社会 新研究',deadline:'2026-08-31',current:30,total:150,category:'提出期限'},
  {id:6103,name:'ことばのきまり',deadline:'2026-07-24',current:18,total:42,category:'学校の宿題'},
  {id:6104,name:'英語 新研究',deadline:'2026-08-31',current:26,total:160,category:'学校の宿題'},
  {id:6105,name:'ジョイフルワーク',deadline:'2026-08-31',current:8,total:60,category:'学校の宿題'}
 ],
 sakuya:[] // update85: 夏休み初期データは片付け済み
};
function assignmentKey(){return 'stepup-assignments-'+current}
function getAssignments(){return getAssignmentsForChild(current)}
function saveAssignments(list){
 list.forEach(item=>{
  const done=Number(item.current)>=Number(item.total);
  ProgressEngine.updateItem(current,item.id,{
   current:item.current,total:item.total,deadline:item.deadline,
   status:done?'completed':(Number(item.current)>0?'in-progress':'not-started'),
   done
  });
 });
}
function daysLeft(date){return Math.max(1,Math.ceil((new Date(date+'T23:59:59')-TODAY)/86400000))}
function dailyTarget(a){return Math.max(0,Math.ceil((Number(a.total)-Number(a.current))/daysLeft(a.deadline)))}
// Sprint 23: 提出期限ページ本体。壱凰・朔埜とも同じ関数で描画し、
// ProgressEngine.getAll()だけをデータ源にする(別データを作らない)。
let pendingDeadlineChecks={}; // {assignmentId: true/false} 「変更を保存」を押すまでは確定しない

// ============================================================
// update85: 冬休み課題を見やすく並べる
// 課題ページの最上部に「❄️ 冬休み課題」のまとまりを置き、
// 提出日が早い順 → 同じ日は教科順 → 完了したものは最後、で並べる。
// 判定: source==='winter2026-seed'（次男12件・長男18件のシード）／
// タイトルが「冬休み課題：」で始まる／「ウインタースクール」を含む。
// 通常リストとは重複表示しない。カードは既存 renderDeadlineCard を再利用。
// ============================================================
const WINTER_SUBJECT_ORDER={'国語':1,'数学':2,'英語':3,'理科':4,'社会':5,'音楽':6,'美術':7,'保健体育':8,'保体':8,'技術・家庭':9,'技家':9,'技術':9,'家庭科':9,'総合':10};
function isWinterAssignment(item){
 if(!item)return false;
 if(item.source==='winter2026-seed')return true;
 const title=String(item.title||'');
 return title.startsWith('冬休み課題：')||title.includes('ウインタースクール');
}
function sortWinterAssignments(list){
 return list.slice().sort((a,b)=>{
  if(!!a.done!==!!b.done)return a.done?1:-1; // 完了は最後
  const da=parseDeadlineDateOnly(a.deadline),db=parseDeadlineDateOnly(b.deadline);
  if(da&&db&&da-db!==0)return da-db;
  if(da&&!db)return -1;
  if(!da&&db)return 1;
  const ra=WINTER_SUBJECT_ORDER[a.subject]||11,rb=WINTER_SUBJECT_ORDER[b.subject]||11;
  if(ra!==rb)return ra-rb;
  return String(a.title||'').localeCompare(String(b.title||''),'ja');
 });
}
function winterAssignmentsHtml(list){
 const winter=sortWinterAssignments(list.filter(isWinterAssignment));
 if(!winter.length)return'';
 const doneCount=winter.filter(a=>a.done).length;
 const rows=winter.map(item=>renderDeadlineCard(item,deadlineInfo(item.deadline,item.done))).join('');
 return `<div class="deadline-group winter-group"><h3 class="deadline-group-title winter-title">❄️ 冬休み課題 <span class="winter-count">${doneCount}/${winter.length}件 完了</span></h3>${rows}</div>`;
}
// ============================================================
// update90: 課題ページ上部「進み具合」パネル
// 冬休み課題の全体バー・教科別バー・今日のおすすめ3件をひと目で。
// 長男は入試ミッション（今日までの分）・どこスタ記録日数・
// 3回チャレンジ達成ページも、次男はウインタースクールの進み具合も出す。
// 既存データだけを使い、新しい記録の仕組みは作らない。
// 冬セクション側のバーは重複するので外し、見出しの件数だけ残す。
// ============================================================
function progressPct(done,total){return total>0?Math.round(done/total*100):0}
function assignmentProgressStats(list,childId,todayKey){
 const winter=(list||[]).filter(isWinterAssignment);
 const winterDone=winter.filter(a=>a.done).length;
 const bySubject={};
 winter.forEach(a=>{
  const s=a.subject||'その他';
  if(!bySubject[s])bySubject[s]={subject:s,done:0,total:0};
  bySubject[s].total++;
  if(a.done)bySubject[s].done++;
 });
 const subjects=Object.values(bySubject).sort((x,y)=>
  ((WINTER_SUBJECT_ORDER[x.subject]||11)-(WINTER_SUBJECT_ORDER[y.subject]||11))
  ||x.subject.localeCompare(y.subject,'ja'))
  .map(s=>({...s,pct:progressPct(s.done,s.total)}));
 // おすすめ: 未完了の冬課題＋（長男）期限が今日までの入試ミッション。
 // 期限が近い順 → 教科順。完了は出さない。
 const pool=winter.filter(a=>!a.done);
 if(childId==='iori'){
  (list||[]).filter(a=>!a.done&&String(a.title||'').startsWith('入試ミッション：')
   &&(a.missionDate||a.deadline)&&(a.missionDate||a.deadline)<=todayKey).forEach(a=>pool.push(a));
 }
 const recommend=sortWinterAssignments(pool).slice(0,3);
 const stats={
  winter:{done:winterDone,total:winter.length,
   remain:winter.length-winterDone,pct:progressPct(winterDone,winter.length)},
  subjects,recommend
 };
 if(childId==='iori'){
  const missions=(list||[]).filter(a=>String(a.title||'').startsWith('入試ミッション：'));
  const due=missions.filter(a=>(a.missionDate||a.deadline)&&(a.missionDate||a.deadline)<=todayKey);
  const dueDone=due.filter(a=>a.done).length;
  stats.mission={done:dueDone,total:due.length,pct:progressPct(dueDone,due.length),
   allTotal:missions.length};
 }else{
  const ws=winter.filter(a=>String(a.title||'').includes('ウインタースクール'));
  const wsDone=ws.filter(a=>a.done).length;
  stats.winterSchool={done:wsDone,total:ws.length,pct:progressPct(wsDone,ws.length)};
 }
 return stats;
}
function progressBarRowHtml(label,done,total,sub){
 const pct=progressPct(done,total);
 return `<div class="prog-row"><div class="prog-row-head"><span>${label}</span>`
  +`<strong>${done}/${total}件</strong></div>`
  +`<div class="prog-bar"><i style="width:${pct}%"></i></div>`
  +(sub?`<p class="prog-sub">${sub}</p>`:'')+`</div>`;
}
function assignmentProgressPanelHtml(list){
 const st=assignmentProgressStats(list,current,PLAN_DATE);
 if(!st.winter.total&&!(st.mission&&st.mission.allTotal))return'';
 let head='';
 if(st.winter.total){
  head=`<div class="prog-head"><span class="prog-label">❄️ 冬休み課題の進み具合</span>`
   +`<strong class="prog-big">${st.winter.done}/${st.winter.total}件</strong></div>`
   +`<div class="prog-bar prog-bar-big"><i style="width:${st.winter.pct}%"></i></div>`
   +`<p class="prog-sub">${st.winter.remain>0
     ?`あと${st.winter.remain}件。<br>少しずつ進めていこう。`
     :'全部できたね。<br>すごい！'}</p>`;
 }
 let extra='';
 if(current==='iori'&&st.mission&&st.mission.allTotal){
  let dokoDays=0;
  try{const d=JSON.parse(localStorage.getItem('stepup-dokosuta-iori')||'[]');
   if(Array.isArray(d))dokoDays=new Set(d).size;}catch(e){}
  let rounds=0;
  try{rounds=hq2RoundsStats('iori').achievedPages||0;}catch(e){}
  extra=progressBarRowHtml('🎓 入試ミッション（今日までの分）',
    st.mission.done,st.mission.total,
    `どこスタ記録 <strong>${dokoDays}日</strong>　🔁 3回チャレンジ達成 <strong>${rounds}ページ</strong>`);
 }else if(current==='sakuya'&&st.winterSchool&&st.winterSchool.total){
  extra=progressBarRowHtml('🏫 ウインタースクール（課題テスト範囲）',
    st.winterSchool.done,st.winterSchool.total,
    '課題テストは1/7・8。<br>ここが進むと安心だね。');
 }
 const subjectRows=st.subjects.length
  ?`<div class="prog-subjects"><span class="prog-label">教科別の進み具合</span>`
   +st.subjects.map(s=>`<div class="prog-subject-row"><span class="prog-subject-name">${escapeHtml(s.subject)}</span>`
    +`<span class="prog-bar prog-bar-mini"><i style="width:${s.pct}%"></i></span>`
    +`<strong>${s.done}/${s.total}件</strong></div>`).join('')+`</div>`:'';
 const recRows=st.recommend.length
  ?`<div class="prog-recommend"><span class="prog-label">⭐ 今日やるならこれ</span>`
   +st.recommend.map(item=>{
     const inPlan=isAssignmentInTodayPlan(item.id);
     const dl=parseDeadlineDateOnly(item.deadline);
     const dlLabel=dl?`${dl.getMonth()+1}/${dl.getDate()}まで`:'';
     return `<div class="prog-rec-row"><div class="prog-rec-main">`
      +`<span class="prog-rec-title">${escapeHtml(item.title)}</span>`
      +(dlLabel?`<small>${dlLabel}</small>`:'')+`</div>`
      +(inPlan?`<span class="prog-rec-done">計画に入っているよ ✓</span>`
        :`<button type="button" class="prog-rec-btn" data-progress-add-plan="${escapeHtml(String(item.id))}">今日の計画に入れる</button>`)
      +`</div>`;
    }).join('')+`</div>`:'';
 return `<section class="prog-panel" aria-label="進み具合">${head}${extra}${subjectRows}${recRows}</section>`;
}
function renderAssignments(){
 assignmentPerson.textContent=(data[current]?.name||'')+' / 提出期限';
 pendingDeadlineChecks={};
 const list=ProgressEngine.getAll(current);
 const groups={};
 DEADLINE_GROUP_ORDER.forEach(cat=>groups[cat]=[]);
 // update85: 冬休み課題は上部のまとまりに出し、通常リストとは重複させない
 list.filter(item=>!isWinterAssignment(item)).forEach(item=>{
  const info=deadlineInfo(item.deadline,item.done);
  groups[info.category].push({item,info});
 });
 Object.keys(groups).forEach(cat=>{
  groups[cat].sort((a,b)=>{
   const da=parseDeadlineDateOnly(a.item.deadline),db=parseDeadlineDateOnly(b.item.deadline);
   if(da&&db)return da-db;
   if(da)return -1;
   if(db)return 1;
   return 0;
  });
 });
 const totalCount=list.length,doneCount=list.filter(a=>a.done).length;
 const urgentCount=groups.overdue.length+groups.today.length+groups.within3.length;
 assignmentSummary.innerHTML=`<div class="assignment-summary-line">登録 ${totalCount}件　｜　期限間近 ${urgentCount}件　｜　完了 ${doneCount}件</div>`;

 if(!list.length){
  assignmentList.innerHTML='<div class="empty-state">提出物はまだ登録されていません。<br>学校から課題が出たら、「提出物を追加」から登録しましょう。</div>';
 }else{
  assignmentList.innerHTML=assignmentProgressPanelHtml(list)+winterAssignmentsHtml(list)+DEADLINE_GROUP_ORDER.filter(cat=>groups[cat].length).map(cat=>{
   const rows=groups[cat].map(({item,info})=>renderDeadlineCard(item,info)).join('');
   return `<div class="deadline-group"><h3 class="deadline-group-title">${DEADLINE_CATEGORY_LABELS[cat]}</h3>${rows}</div>`;
  }).join('');
 }
 wireDeadlineCardEvents();
 refreshBulkCompleteBtn();
}
function formatDeadlineJapanese(deadline){
 const dl=parseDeadlineDateOnly(deadline);
 if(!dl)return'未設定';
 const w=['日','月','火','水','木','金','土'][dl.getDay()];
 return `${dl.getFullYear()}/${String(dl.getMonth()+1).padStart(2,'0')}/${String(dl.getDate()).padStart(2,'0')}（${w}）`;
}
function renderDeadlineCard(item,info){
 const type=resolveProgressType(item);
 const unit=item.unit||'ページ';
 const typeLabel=type==='numeric'?'ページ・回数型':type==='status'?'状態型':'完了チェック型';
 let progressBlock='';
 if(type==='numeric'&&item.total!=null){
  const cur=item.current||0,total=item.total,remain=Math.max(0,total-cur),pct=Math.min(100,Math.round(cur/total*100));
  progressBlock=`<div class="subm-progress-card">
   <small>進捗状況</small>
   <div class="subm-progress-bar"><i style="width:${pct}%"></i></div>
   <div class="subm-progress-pct">${pct}%</div>
   <div class="subm-progress-figures">
    <div><small>現在値</small><strong>${cur}${unit}</strong></div>
    <div><small>目標値</small><strong>${total}${unit}</strong></div>
    <div><small>残り</small><strong>${remain}${unit}</strong></div>
   </div>
  </div>`;
 }else if(type==='status'){
  progressBlock=`<div class="subm-progress-card"><small>状態</small><strong>${escapeHtml(item.progress||'未着手')}</strong></div>`;
 }
 const detailRows=[
  ['進捗形式',typeLabel],
  type==='numeric'?['単位',escapeHtml(unit)]:null,
  item.subject?['教科',escapeHtml(item.subject)]:null,
  ['メモ',item.note?escapeHtml(item.note):'なし']
 ].filter(Boolean).map(([k,v])=>`<div class="subm-detail-row"><span>${k}</span><span>${v}</span></div>`).join('');
 const inPlan=isAssignmentInTodayPlan(item.id);
 const addToPlanBtn=item.done?'':(inPlan
  ?`<p class="subm-plan-registered">この課題は今日の計画に登録済みです</p>`
  :`<button type="button" data-open-add-to-plan="${item.id}" class="subm-add-to-plan-btn">今日の計画へ追加</button>`);
 return `<article class="subm-card cat-${info.category}" data-assignment-id="${item.id}">
  <div class="subm-detail">
   <div class="subm-title-row"><h3 class="subm-title">${escapeHtml(item.title)}</h3>${item.subject?`<span class="subm-subject-badge">${escapeHtml(item.subject)}</span>`:''}</div>
   <div class="subm-deadline-row">
    <div class="subm-deadline-block"><small>提出期限</small><strong>${formatDeadlineJapanese(item.deadline)}</strong></div>
    <div class="subm-days-badge cat-${info.category}"><small>期限まで</small><strong>${info.label}</strong></div>
   </div>
   ${progressBlock}
   <div class="subm-detail-list">${detailRows}</div>
   <label class="subm-complete-check"><input type="checkbox" data-deadline-check="${item.id}" ${item.done?'checked':''}> 完了済みにする</label>
   <p class="subm-save-hint">チェック内容は「変更を保存」を押すまで反映されません</p>
   <button type="button" data-deadline-edit="${item.id}" class="subm-edit-toggle-btn">編集</button>
   ${addToPlanBtn}
   <div id="addToPlan-${item.id}" class="subm-add-to-plan-form hidden">
    <label>開始時刻<input type="time" class="atp-start" value="19:00"></label>
    <label>予定時間（分）<input type="number" class="atp-duration" min="5" step="5" value="30"></label>
    <label>取り組むページ範囲（任意）<input type="text" class="atp-pages" placeholder="例：12〜14ページ" value="${item.pageStart!=null&&item.pageEnd!=null?`${item.pageStart}〜${item.pageEnd}`:''}"></label>
    <label>メモ（任意）<input type="text" class="atp-memo" placeholder="任意"></label>
    <button type="button" class="atp-confirm-btn" data-atp-confirm="${item.id}" data-atp-title="${escapeHtml(item.title)}">この内容で今日の計画へ追加</button>
   </div>
  </div>
  <div id="deadlineEdit-${item.id}" class="subm-edit hidden">
   <h4>編集</h4>
   ${renderDeadlineEditForm(item)}
  </div>
 </article>`;
}
function renderDeadlineEditForm(item){
 const type=resolveProgressType(item);
 return `
  <label>提出物名<input type="text" class="de-name" value="${escapeHtml(item.title)}"></label>
  <label>教科<input type="text" class="de-subject" value="${escapeHtml(item.subject||'')}"></label>
  <label>提出期限<input type="date" class="de-deadline" value="${item.deadline&&/^\d{4}-\d{2}-\d{2}$/.test(item.deadline)?item.deadline:''}"></label>
  <label>進捗形式
   <select class="de-type">
    <option value="numeric" ${type==='numeric'?'selected':''}>ページ・回数型</option>
    <option value="status" ${type==='status'?'selected':''}>状態型</option>
    <option value="check" ${type==='check'?'selected':''}>完了チェック型</option>
   </select>
  </label>
  <label>現在値<input type="number" class="de-current" value="${item.current!=null?item.current:0}" min="0"></label>
  <label>目標値<input type="number" class="de-total" value="${item.total!=null?item.total:10}" min="1"></label>
  <label>単位<input type="text" class="de-unit" value="${escapeHtml(item.unit||'ページ')}"></label>
  <label>状態<input type="text" class="de-status" value="${escapeHtml(item.progress||'')}" placeholder="例：下書き中"></label>
  <label>メモ<input type="text" class="de-note" value="${escapeHtml(item.note||'')}"></label>
  <div class="subm-edit-actions"><button type="button" class="de-save" data-de-save="${item.id}">保存する</button><button type="button" class="de-cancel" data-de-cancel="${item.id}">キャンセル</button></div>
 `;
}
function wireDeadlineCardEvents(){
 document.querySelectorAll('[data-deadline-check]').forEach(cb=>{
  cb.onchange=()=>{pendingDeadlineChecks[cb.dataset.deadlineCheck]=cb.checked};
 });
 document.querySelectorAll('[data-deadline-edit]').forEach(btn=>{
  btn.onclick=()=>{
   const form=document.querySelector(`#deadlineEdit-${CSS.escape(btn.dataset.deadlineEdit)}`);
   form?.classList.toggle('hidden');
  };
 });
 // Sprint 66: 「今日の計画へ追加」ボタン(確認フォームの開閉)
 document.querySelectorAll('[data-progress-add-plan]').forEach(btn=>{
  btn.onclick=()=>{
   const item=ProgressEngine.getAll(current).find(x=>String(x.id)===btn.dataset.progressAddPlan);
   if(item)addAssignmentToTodayPlan(item.id,item.title,'19:00',30);
   renderAssignments();
  };
 });
 document.querySelectorAll('[data-open-add-to-plan]').forEach(btn=>{
  btn.onclick=()=>{
   const form=document.querySelector(`#addToPlan-${CSS.escape(btn.dataset.openAddToPlan)}`);
   form?.classList.toggle('hidden');
  };
 });
 // 確認フォームの「この内容で今日の計画へ追加」ボタン
 document.querySelectorAll('[data-atp-confirm]').forEach(btn=>{
  btn.onclick=()=>{
   const assignmentId=btn.dataset.atpConfirm;
   const title=btn.dataset.atpTitle;
   const form=btn.closest('.subm-add-to-plan-form');
   const startTime=form.querySelector('.atp-start').value||'19:00';
   const durationMinutes=Number(form.querySelector('.atp-duration').value)||30;
   const pagesText=form.querySelector('.atp-pages').value.trim();
   const memo=form.querySelector('.atp-memo').value.trim();
   // 「12〜14ページ」等の簡易テキストからpageStart/pageEndを推測せず、そのままproblemRange扱いにする
   // (ページ範囲は課題フォーム側の数値項目とは別に、ここでは自由記述として保持する)
   const added=addAssignmentToTodayPlan(assignmentId,title,startTime,durationMinutes,{problemRange:pagesText,memo});
   if(added){
    showDeadlineSaveStatus('今日の計画へ追加しました');
    renderAssignments();
    render();
   }else{
    showDeadlineSaveStatus('この課題は今日の計画に登録済みです');
   }
  };
 });
 document.querySelectorAll('[data-de-cancel]').forEach(btn=>{
  btn.onclick=()=>{document.querySelector(`#deadlineEdit-${CSS.escape(btn.dataset.deCancel)}`)?.classList.add('hidden')};
 });
 document.querySelectorAll('[data-de-save]').forEach(btn=>{
  btn.onclick=()=>{
   const id=btn.dataset.deSave;
   const card=btn.closest('.subm-edit');
   if(!card)return;
   const patch={
    title:card.querySelector('.de-name')?.value.trim()||'名称未設定',
    subject:card.querySelector('.de-subject')?.value.trim()||'',
    deadline:card.querySelector('.de-deadline')?.value||null,
    progressType:card.querySelector('.de-type')?.value||'check',
    current:Number(card.querySelector('.de-current')?.value)||0,
    total:Math.max(1,Number(card.querySelector('.de-total')?.value)||1),
    unit:card.querySelector('.de-unit')?.value.trim()||'ページ',
    progress:card.querySelector('.de-status')?.value.trim()||'',
    note:card.querySelector('.de-note')?.value.trim()||''
   };
   ProgressEngine.updateItem(current,id,patch);
   showDeadlineSaveStatus(`${patch.title}を更新しました`);
   renderAssignments();
   render();
  };
 });
}
function showDeadlineSaveStatus(message){
 const el=document.querySelector('#deadlineSaveStatus');
 if(!el)return;
 el.textContent=message;
 clearTimeout(window.deadlineSaveStatusTimer);
 window.deadlineSaveStatusTimer=setTimeout(()=>{if(el.textContent===message)el.textContent=''},3000);
}
document.querySelector('#saveDeadlineChangesBtn')?.addEventListener('click',()=>{
 const ids=Object.keys(pendingDeadlineChecks);
 if(!ids.length){showDeadlineSaveStatus('変更はありません');return}
 let lastTitle='',count=0;
 ids.forEach(id=>{
  const checked=pendingDeadlineChecks[id];
  const item=ProgressEngine.getAll(current).find(x=>x.id===id);
  if(!item||item.done===checked)return;
  ProgressEngine.updateItem(current,id,{done:checked,status:checked?'completed':'not-started'});
  lastTitle=item.title;count++;
 });
 pendingDeadlineChecks={};
 if(count===1)showDeadlineSaveStatus(`${lastTitle}を完了にしました`);
 else if(count>1)showDeadlineSaveStatus(`${count}件を更新しました`);
 else showDeadlineSaveStatus('変更はありません');
 renderAssignments();
 render();
});
// ============================================================
// 課題の一括完了（第2次改修-2）
// 課題・提出物画面に「未完了をすべて完了にする」ボタンを追加する。
// index.htmlは変更しないため、ボタンはこのコードが生成して
// #assignmentSummary の直後へ差し込む。
// 完了の付け方は「変更を保存」ボタンと同じ経路
// （ProgressEngine.updateItem で {done:true, status:'completed'}）。
// ============================================================
function ensureBulkCompleteBtn(){
 let btn=document.querySelector('#bulkCompleteBtn');
 if(btn)return btn;
 btn=document.createElement('button');
 btn.id='bulkCompleteBtn';
 btn.type='button';
 btn.className='bulk-complete-btn';
 btn.textContent='未完了をすべて完了にする';
 btn.onclick=()=>{
  const pending=ProgressEngine.getAll(current).filter(a=>!a.done);
  if(!pending.length)return;
  if(!confirm(`未完了の課題 ${pending.length}件をすべて完了にしますか？`))return;
  pending.forEach(item=>ProgressEngine.updateItem(current,item.id,{done:true,status:'completed'}));
  showDeadlineSaveStatus(`${pending.length}件を完了にしました`);
  renderAssignments();
  render();
 };
 const summary=document.querySelector('#assignmentSummary');
 if(summary&&summary.parentNode){summary.parentNode.insertBefore(btn,summary.nextSibling)}
 return btn;
}
function refreshBulkCompleteBtn(){
 const btn=ensureBulkCompleteBtn();
 const pendingCount=ProgressEngine.getAll(current).filter(a=>!a.done).length;
 btn.disabled=pendingCount===0;
 btn.textContent=pendingCount?`未完了をすべて完了にする（${pendingCount}件）`:'未完了の課題はありません';
}
// ============================================================
// 期末対策課題の自動登録（第3次改修）
// アプリ起動時に1回だけ、期末テスト対策の課題（期限は全て2026-11-15）を、
// 通常の「課題を追加」と同じ形のカスタム課題として登録する。
// 実行済みかどうかは localStorage のフラグキーで管理し、
// 同じタイトルの課題が既にある子どもには、その項目は入れない。
// 数値（ページ）型の目標ページ数は未設定（total=null）で登録する。
// 実際のページ数は、課題カードの「編集」から後で入力する想定。
// （total=null の項目は、既存の表示・計画ロジックで安全に扱われる）
// ============================================================
const FINALS_2026_SEED_FLAG_KEY='stepup-seeded-finals-2026';
const FINALS_2026_DEADLINE='2026-11-15';
const FINALS_2026_SEED_ITEMS={
 iori:[
  {subject:'数学',title:'相似な図形（性質と相似比）',material:'教科書・数学の友',progressType:'numeric'},
  {subject:'数学',title:'関数y＝ax²の復習と利用',material:'教科書・数学の友',progressType:'numeric'},
  {subject:'英語',title:'分詞と関係代名詞の文法',material:'教科書・ジョイフルワーク',progressType:'numeric'},
  {subject:'英語',title:'文法の復習（不定詞・間接疑問文）',material:'新研究',progressType:'check'},
  {subject:'理科',title:'運動とエネルギー（力・仕事）',material:'教科書・理科の完全学習',progressType:'numeric'},
  {subject:'社会',title:'歴史の続き（戦後〜現代）',material:'歴史の教科書・歴史の学習',progressType:'numeric'},
  {subject:'社会',title:'公民（政治のしくみ）',material:'公民の教科書・公民の学習',progressType:'numeric'},
  {subject:'国語',title:'漢字と文法（ことばのきまり）',material:'10問漢字・ことばのきまり',progressType:'numeric'}
 ],
 sakuya:[
  {subject:'数学',title:'方程式の計算と利用',material:'教科書・数学の友',progressType:'numeric'},
  {subject:'数学',title:'比例・反比例',material:'教科書',progressType:'numeric'},
  {subject:'英語',title:'三単現のsとUnit5〜の文法',material:'教科書・ジョイフルワーク',progressType:'numeric'},
  {subject:'英語',title:'単語・文法の復習（1学期〜中間）',material:'語順トレーニング',progressType:'check'},
  {subject:'理科',title:'状態変化と密度',material:'教科書・理科の完全学習',progressType:'numeric'},
  {subject:'社会',title:'歴史の続き（中世）',material:'歴史の教科書・歴史の学習',progressType:'numeric'},
  {subject:'国語',title:'次の単元と漢字',material:'教科書・漢字スキル',progressType:'numeric'}
 ]
};
function seedFinals2026Assignments(){
 try{
  if(localStorage.getItem(FINALS_2026_SEED_FLAG_KEY))return;
  const now=new Date().toISOString();
  Object.keys(FINALS_2026_SEED_ITEMS).forEach(childId=>{
   const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
   const customs=getCustomAssignments(childId);
   FINALS_2026_SEED_ITEMS[childId].forEach((def,index)=>{
    if(existingTitles.has(def.title))return;
    const entry={
     id:`${childId}-custom-finals2026-${index+1}`,subject:def.subject,title:def.title,scope:'',
     deadline:FINALS_2026_DEADLINE,category:'',status:'not-started',done:false,
     progress:'',remaining:'',note:'',progressType:def.progressType,source:'finals2026-seed',
     material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
     updatedAt:now,createdAt:now
    };
    if(def.progressType==='numeric'){entry.current=0;entry.total=null;entry.unit='ページ'}
    customs.push(entry);
    existingTitles.add(def.title);
   });
   saveCustomAssignments(childId,customs);
  });
  localStorage.setItem(FINALS_2026_SEED_FLAG_KEY,'true');
 }catch(e){console.error('期末対策課題の自動登録に失敗しました',e)}
}
seedFinals2026Assignments();
// ============================================================
// 11月家庭学習課題の自動登録（新研究・壱凰のみ）
// アプリ起動時に1回だけ、中3・11月の家庭学習予定表にある新研究の
// 「家でやる」分と「学校で出す（提出）」分を、期末対策シードと同じ形の
// カスタム課題として登録する。期限・目標ページ数は予定表どおりに設定する。
// 実行済みかどうかは localStorage のフラグキーで管理し、
// 同じタイトルの課題が既にある場合は、その項目は入れない。
// ============================================================
const NOV_2026_IORI_SEED_FLAG_KEY='stepup-seeded-nov2026-iori';
const NOV_2026_IORI_SEED_ITEMS=[
 {subject:'英語',title:'新研究 英語⑤ P28〜31',deadline:'2026-11-02',total:4},
 {subject:'英語',title:'新研究 英語⑥〜⑦ P32〜39',deadline:'2026-11-03',total:8},
 {subject:'数学',title:'新研究 数学⑨ P44〜53',deadline:'2026-11-04',total:10},
 {subject:'理科',title:'新研究 理科㉓ P126〜131',deadline:'2026-11-05',total:6},
 {subject:'英語',title:'新研究 英語⑧ P40〜43',deadline:'2026-11-06',total:4},
 {subject:'英語',title:'新研究 英語⑨〜⑩ P44〜57',deadline:'2026-11-07',total:14},
 {subject:'国語',title:'新研究 国語⑥ P36〜39',deadline:'2026-11-18',total:4},
 {subject:'数学',title:'新研究 数学㉓ P120〜123',deadline:'2026-11-19',total:4},
 {subject:'社会',title:'新研究 社会⑥ P30〜35',deadline:'2026-11-20',total:6},
 {subject:'社会',title:'新研究 社会⑦ P36〜39',deadline:'2026-11-21',total:4},
 {subject:'社会',title:'新研究 社会⑧〜⑩ P40〜55',deadline:'2026-11-22',total:16},
 {subject:'理科',title:'新研究 理科④ P18〜21',deadline:'2026-11-25',total:4},
 {subject:'国語',title:'新研究 国語⑦ P40〜43',deadline:'2026-11-26',total:4},
 {subject:'理科',title:'新研究 理科⑤ P32〜35',deadline:'2026-11-27',total:4},
 {subject:'理科',title:'新研究 理科⑥〜⑧ P36〜49',deadline:'2026-11-28',total:14},
 {subject:'社会',title:'新研究 社会⑪ P56〜59',deadline:'2026-11-30',total:4},
 {subject:'数学',title:'【提出】新研究 数学④〜⑧ P20〜43',deadline:'2026-11-02',total:24},
 {subject:'英語',title:'【提出】新研究 英語⑤〜⑦ P28〜39',deadline:'2026-11-04',total:12},
 {subject:'数学',title:'【提出】新研究 数学⑨ P44〜53',deadline:'2026-11-05',total:10},
 {subject:'理科',title:'【提出】新研究 理科㉓ P126〜131',deadline:'2026-11-06',total:6},
 {subject:'英語',title:'【提出】新研究 英語⑧〜⑩ P40〜57',deadline:'2026-11-09',total:18},
 {subject:'国語',title:'【提出】新研究 国語⑥ P36〜39',deadline:'2026-11-19',total:4},
 {subject:'数学',title:'【提出】新研究 数学㉓ P120〜123',deadline:'2026-11-20',total:4},
 {subject:'社会',title:'【提出】新研究 社会⑥〜⑩ P30〜55',deadline:'2026-11-25',total:26},
 {subject:'理科',title:'【提出】新研究 理科④ P18〜21',deadline:'2026-11-26',total:4},
 {subject:'国語',title:'【提出】新研究 国語⑦ P40〜43',deadline:'2026-11-27',total:4},
 {subject:'理科',title:'【提出】新研究 理科⑤〜⑧ P32〜49',deadline:'2026-11-30',total:18}
];
function seedNov2026Iori(){
 try{
  if(localStorage.getItem(NOV_2026_IORI_SEED_FLAG_KEY))return;
  const now=new Date().toISOString();
  const childId='iori';
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  const customs=getCustomAssignments(childId);
  NOV_2026_IORI_SEED_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   const entry={
    id:`${childId}-custom-nov2026-${index+1}`,subject:def.subject,title:def.title,scope:'',
    deadline:def.deadline,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:'',progressType:'numeric',source:'nov2026-seed',
    material:'新研究',pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   entry.current=0;entry.total=def.total;entry.unit='ページ';
   customs.push(entry);
   existingTitles.add(def.title);
  });
  saveCustomAssignments(childId,customs);
  localStorage.setItem(NOV_2026_IORI_SEED_FLAG_KEY,'true');
 }catch(e){console.error('11月家庭学習課題の自動登録に失敗しました',e)}
}
seedNov2026Iori();
// ============================================================
// 中1社会・期末確定範囲への課題差し替え（朔埜のみ）
// 先生の口頭発表で、社会の期末範囲は「歴史は平安時代のみ、
// 地理はアジア州・ヨーロッパ州・アフリカ州のみ」と判明したため、
// 予測で登録した「社会 歴史の続き（中世）」を確定範囲の2件に差し替える。
// 旧課題は未着手（進捗なし・未完了）の場合だけ取り除き、
// 少しでも進めている場合は消さずに残す。
// ============================================================
const FINALS_SCOPE_SAKUYA_SOCIAL_FLAG_KEY='stepup-seeded-finals-scope-sakuya-social';
const FINALS_SCOPE_SAKUYA_SOCIAL_REMOVE_TITLE='社会 歴史の続き（中世）';
const FINALS_SCOPE_SAKUYA_SOCIAL_DEADLINE='2026-11-15';
const FINALS_SCOPE_SAKUYA_SOCIAL_ITEMS=[
 {subject:'社会',title:'社会 地理（アジア州・ヨーロッパ州・アフリカ州）',material:'地理の教科書・地理の学習',progressType:'check'},
 {subject:'社会',title:'社会 歴史（平安時代）',material:'歴史の教科書・歴史の学習',progressType:'check'}
];
function seedFinalsScopeSakuyaSocial(){
 try{
  if(localStorage.getItem(FINALS_SCOPE_SAKUYA_SOCIAL_FLAG_KEY))return;
  const now=new Date().toISOString();
  const childId='sakuya';
  let customs=getCustomAssignments(childId);
  // 処理1：予測の中世課題が未着手なら取り除く（進捗がある場合は残す）
  customs=customs.filter(it=>{
   if(it.source==='finals2026-seed'&&it.title===FINALS_SCOPE_SAKUYA_SOCIAL_REMOVE_TITLE){
    const started=(typeof it.current==='number'&&it.current>0)||it.done;
    if(!started)return false;
   }
   return true;
  });
  // 処理2：確定範囲の2件を追加（同タイトルがあればスキップ）
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  FINALS_SCOPE_SAKUYA_SOCIAL_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   const entry={
    id:`${childId}-custom-finals-scope-${index+1}`,subject:def.subject,title:def.title,scope:'',
    deadline:FINALS_SCOPE_SAKUYA_SOCIAL_DEADLINE,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:'',progressType:def.progressType,source:'finals-scope-seed',
    material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   customs.push(entry);
   existingTitles.add(def.title);
  });
  saveCustomAssignments(childId,customs);
  localStorage.setItem(FINALS_SCOPE_SAKUYA_SOCIAL_FLAG_KEY,'true');
 }catch(e){console.error('中1社会の確定範囲への課題差し替えに失敗しました',e)}
}
seedFinalsScopeSakuyaSocial();
// ============================================================
// 中1期末・正式範囲（2026-11-09受領）への課題追加・差し替え（朔埜のみ）
// 正式な範囲表が出たため、口頭発表ベースの社会2件を正式範囲の題名に
// 差し替え、未カバーだった教科・単元の課題を追加する（期限は全て2026-11-15）。
// 差し替え対象は未着手（進捗なし・未完了）の場合だけ取り除き、
// 少しでも進めている場合は消さずに残す。
// ============================================================
const FINALS_FORMAL_SAKUYA_FLAG_KEY='stepup-seeded-finals-formal-sakuya';
const FINALS_FORMAL_SAKUYA_DEADLINE='2026-11-15';
const FINALS_FORMAL_SAKUYA_REMOVE_TITLES=[
 '社会 地理（アジア州・ヨーロッパ州・アフリカ州）',
 '社会 歴史（平安時代）'
];
const FINALS_FORMAL_SAKUYA_ITEMS=[
 {subject:'社会',title:'社会 地理（アジア州・アフリカ州）',material:'地理の教科書・地理の学習',progressType:'check'},
 {subject:'社会',title:'社会 歴史（古代までの日本）',material:'歴史の教科書・歴史の学習',progressType:'check'},
 {subject:'国語',title:'国語 漢字スキル⑲〜㉘と音訓',material:'あかねこ漢字スキル・教科書',progressType:'check'},
 {subject:'国語',title:'国語 シジュウカラと蓬莱の玉の枝',material:'教科書・国語の学習',progressType:'check'},
 {subject:'英語',title:'英語 Unit5・6の文法（現在進行形・Whose/Which）',material:'教科書・ジョイフルワーク',progressType:'check'},
 {subject:'英語',title:'英語 単語のつづりと語順トレーニング',material:'教科書・語順トレーニング',progressType:'check'},
 {subject:'理科',title:'理科 溶解度と再結晶',material:'教科書・理科の完全学習',progressType:'check'},
 {subject:'理科',title:'理科 光の反射と調べ学習（蒸留）',material:'教科書・理科便覧',progressType:'check'},
 {subject:'音楽',title:'音楽 魔王とかっこう・楽譜の約束',material:'音楽の教科書・器楽教科書',progressType:'check'},
 {subject:'美術',title:'美術 色の整理と手のデッサン',material:'美術資料',progressType:'check'},
 {subject:'保健体育',title:'保健体育 保健の語句とバドミントン・ソフトボール',material:'教科書・保健体育ノート',progressType:'check'}
];
function seedFinalsFormalSakuya(){
 try{
  if(localStorage.getItem(FINALS_FORMAL_SAKUYA_FLAG_KEY))return;
  const now=new Date().toISOString();
  const childId='sakuya';
  let customs=getCustomAssignments(childId);
  // 処理1：口頭発表ベースの社会2件が未着手なら取り除く（進捗がある場合は残す）
  customs=customs.filter(it=>{
   if((it.source==='finals-scope-seed'||it.source==='finals2026-seed')&&FINALS_FORMAL_SAKUYA_REMOVE_TITLES.includes(it.title)){
    const started=(typeof it.current==='number'&&it.current>0)||it.done;
    if(!started)return false;
   }
   return true;
  });
  // 処理2：正式範囲の課題を追加（同タイトルがあればスキップ）
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  FINALS_FORMAL_SAKUYA_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   const entry={
    id:`${childId}-custom-finals-formal-${index+1}`,subject:def.subject,title:def.title,scope:'',
    deadline:FINALS_FORMAL_SAKUYA_DEADLINE,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:'',progressType:def.progressType,source:'finals-formal-seed',
    material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   customs.push(entry);
   existingTitles.add(def.title);
  });
  saveCustomAssignments(childId,customs);
  localStorage.setItem(FINALS_FORMAL_SAKUYA_FLAG_KEY,'true');
 }catch(e){console.error('中1期末の正式範囲への課題追加に失敗しました',e)}
}
seedFinalsFormalSakuya();
// ============================================================
// 中3期末・正式範囲（2026-11-09受領）への課題追加・差し替え（壱凰のみ）
// 正式な範囲表が出たため、予測版の期末課題8件を正式範囲の題名に
// 差し替え、提出物8件（期限は教科ごと）とテスト勉強18件の
// 合計26件を追加する。差し替え対象は未着手（進捗なし・未完了）の
// 場合だけ取り除き、少しでも進めている場合は消さずに残す。
// ============================================================
const FINALS_FORMAL_IORI_FLAG_KEY='stepup-seeded-finals-formal-iori';
const FINALS_FORMAL_IORI_DEFAULT_DEADLINE='2026-11-15';
const FINALS_FORMAL_IORI_REMOVE_TITLES=[
 '相似な図形（性質と相似比）',
 '関数y＝ax²の復習と利用',
 '分詞と関係代名詞の文法',
 '文法の復習（不定詞・間接疑問文）',
 '運動とエネルギー（力・仕事）',
 '歴史の続き（戦後〜現代）',
 '公民（政治のしくみ）',
 '漢字と文法（ことばのきまり）'
];
const FINALS_FORMAL_IORI_ITEMS=[
 // 提出物（期限は教科ごと）
 {subject:'理科',title:'完全学習（ノート）P36〜43を終わらせる',material:'理科の完全学習',progressType:'numeric',deadline:'2026-11-12'},
 {subject:'保体',title:'保体ノートP14〜21・P24〜35（要点のまとめ・深めようまで）',material:'保体ノート',progressType:'numeric',deadline:'2026-11-16'},
 {subject:'家庭',title:'ハンドノートP20〜31（丸つけまで）',material:'ハンドノート家庭分野',progressType:'numeric',deadline:'2026-11-17'},
 {subject:'国語',title:'国語の学習を提出できる状態にする',material:'国語の学習',progressType:'numeric',deadline:'2026-11-17'},
 {subject:'国語',title:'10問漢字P20〜33を提出できる状態にする',material:'10問漢字',progressType:'numeric',deadline:'2026-11-17'},
 {subject:'社会',title:'公民の学習（本誌）P12〜49＋くりかえしノートP7〜P25',material:'公民の学習・くりかえしノート',progressType:'numeric',deadline:'2026-11-18'},
 {subject:'英語',title:'ジョイフルワークP50〜83',material:'ジョイフルワーク',progressType:'numeric',deadline:'2026-11-15'},
 {subject:'技術',title:'夏休みのプリント・MMシートの未提出分',material:'プリント・MMシート',progressType:'check',deadline:'2026-11-18'},
 // テスト勉強（期限は原則2026-11-15）
 {subject:'数学',title:'関数 y＝ax²（式・グラフ・変域・変化の割合・利用）',material:'教科書・数学の友',progressType:'numeric'},
 {subject:'数学',title:'相似な図形（性質・相似条件・平行線と線分の比・中点連結定理）',material:'教科書・数学の友',progressType:'numeric'},
 {subject:'英語',title:'分詞の後置修飾と接触節・関係代名詞',material:'教科書・ジョイフルワーク',progressType:'numeric'},
 {subject:'英語',title:'新研究の復習問題（本誌P40〜57）',material:'新研究',progressType:'numeric'},
 {subject:'理科',title:'力の合成・分解と物体の運動（作図の練習を含む）',material:'教科書・理科の完全学習',progressType:'numeric'},
 {subject:'理科',title:'仕事・仕事率と力学的エネルギー（計算の練習）',material:'教科書・理科の完全学習',progressType:'numeric'},
 {subject:'社会',title:'公民（人権と憲法）',material:'公民の教科書・公民の学習・憲法条文プリント',progressType:'numeric'},
 {subject:'社会',title:'公民（政治のしくみ：国会・内閣・裁判所・選挙・地方自治）',material:'公民の教科書・公民の学習',progressType:'numeric'},
 {subject:'社会',title:'公民（経済のしくみと暮らし）',material:'公民の教科書・公民の学習・資料集',progressType:'numeric'},
 {subject:'国語',title:'「故郷」の読解と漢字',material:'教科書・授業ノート',progressType:'numeric'},
 {subject:'国語',title:'和歌の世界（古今和歌集仮名序・君待つと）と慣用句・ことわざ・故事成語',material:'教科書',progressType:'numeric'},
 {subject:'国語',title:'国語の学習P72〜101・P112〜120と国語演習⑥⑦⑧・ことばのきまりP21〜24',material:'国語の学習・国語演習・ことばのきまり',progressType:'numeric'},
 {subject:'技術',title:'情報の技術とフローチャート（記号と読み書き）',material:'教科書・技術ノート',progressType:'numeric'},
 {subject:'家庭',title:'食生活（栄養・食品・調理）と五大栄養素の復習',material:'教科書・ハンドノート',progressType:'numeric'},
 {subject:'保体',title:'保健（教科書P136〜161の要点）',material:'教科書・保体ノート',progressType:'numeric'},
 {subject:'保体',title:'体育分野（タグラグビー・水泳・ハンドボールのルール）',material:'タグラグビーまとめプリント・アクティブ',progressType:'check'},
 {subject:'音楽',title:'音楽の約束（記号・用語）と合唱曲・リコーダー・鑑賞2曲',material:'教科書・プリント',progressType:'check'},
 {subject:'美術',title:'ダ・ヴィンチとフェルメールの鑑賞＋手のデッサンの練習',material:'教科書・資料集・授業プリント',progressType:'check'}
];
function seedFinalsFormalIori(){
 try{
  if(localStorage.getItem(FINALS_FORMAL_IORI_FLAG_KEY))return;
  const now=new Date().toISOString();
  const childId='iori';
  let customs=getCustomAssignments(childId);
  // 処理1：予測版の期末課題が未着手なら取り除く（進捗がある場合は残す）
  customs=customs.filter(it=>{
   if(it.source==='finals2026-seed'&&FINALS_FORMAL_IORI_REMOVE_TITLES.includes(it.title)){
    const started=(typeof it.current==='number'&&it.current>0)||it.done;
    if(!started)return false;
   }
   return true;
  });
  // 処理2：正式範囲の課題26件を追加（同タイトルがあればスキップ）
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  FINALS_FORMAL_IORI_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   const entry={
    id:`${childId}-custom-finals-formal-${index+1}`,subject:def.subject,title:def.title,scope:'',
    deadline:def.deadline||FINALS_FORMAL_IORI_DEFAULT_DEADLINE,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:'',progressType:def.progressType,source:'finals-formal-seed',
    material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   if(def.progressType==='numeric'){entry.current=0;entry.total=null;entry.unit='ページ'}
   customs.push(entry);
   existingTitles.add(def.title);
  });
  saveCustomAssignments(childId,customs);
  localStorage.setItem(FINALS_FORMAL_IORI_FLAG_KEY,'true');
 }catch(e){console.error('中3期末の正式範囲への課題追加に失敗しました',e)}
}
seedFinalsFormalIori();
// ============================================================
// 学習の診断対策課題の自動登録（壱凰のみ）
// 愛知県学習の診断（2026-12-11の実力テスト想定）に向けた第1弾教材
// （数学ドリル・理科4分野・社会地理総合）の勉強タスク12件を、
// 期末対策シードと同じ形のカスタム課題として登録する。
// 期限は全て2026-12-11。既存の課題には一切手を付けない。
// 実行済みかどうかは localStorage のフラグキーで管理し、
// 同じタイトルの課題が既にある場合は、その項目は入れない。
// ============================================================
const SHINDAN_2026_SEED_FLAG_KEY='stepup-seeded-shindan-2026';
const SHINDAN_2026_DEADLINE='2026-12-11';
const SHINDAN_2026_SEED_ITEMS=[
 {subject:'数学',title:'基本問題ドリル 前半（正・負の数〜平方根）',material:'アプリ教材（数学 基本問題ドリル）',progressType:'check'},
 {subject:'数学',title:'基本問題ドリル 後半（二次方程式〜弧と円周角）',material:'アプリ教材（数学 基本問題ドリル）',progressType:'check'},
 {subject:'数学',title:'基本問題ドリルのまちがい直し',material:'アプリ教材（数学 基本問題ドリル）',progressType:'check'},
 {subject:'理科',title:'血液の循環（暗記シート＋一問一答）',material:'アプリ教材（理科 暗記シート・一問一答）',progressType:'check'},
 {subject:'理科',title:'化学変化と物質の質量（暗記シート＋一問一答）',material:'アプリ教材（理科 暗記シート・一問一答）',progressType:'check'},
 {subject:'理科',title:'化学変化と物質の質量の予想問題（計算）',material:'アプリ教材（理科 予想問題）',progressType:'check'},
 {subject:'理科',title:'前線と天気の変化（暗記シート＋一問一答）',material:'アプリ教材（理科 暗記シート・一問一答）',progressType:'check'},
 {subject:'理科',title:'地層のでき方（暗記シート＋一問一答）',material:'アプリ教材（理科 暗記シート・一問一答）',progressType:'check'},
 {subject:'社会',title:'日本地理総合（暗記シート＋カード）',material:'アプリ教材（社会 暗記シート・暗記カード）',progressType:'check'},
 {subject:'社会',title:'世界地理総合（暗記シート＋カード）',material:'アプリ教材（社会 暗記シート・暗記カード）',progressType:'check'},
 {subject:'社会',title:'地理総合の一問一答・予想問題',material:'アプリ教材（社会 一問一答・予想問題）',progressType:'check'},
 {subject:'社会',title:'地理総合の予想問題（資料読み取り型）',material:'アプリ教材（社会 予想問題・資料読み取り型）',progressType:'check'}
];
function seedShindan2026(){
 try{
  if(localStorage.getItem(SHINDAN_2026_SEED_FLAG_KEY))return;
  const now=new Date().toISOString();
  const childId='iori';
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  const customs=getCustomAssignments(childId);
  SHINDAN_2026_SEED_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   const entry={
    id:`${childId}-custom-shindan2026-${index+1}`,subject:def.subject,title:def.title,scope:'',
    deadline:SHINDAN_2026_DEADLINE,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:'',progressType:def.progressType,source:'shindan2026-seed',
    material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   customs.push(entry);
   existingTitles.add(def.title);
  });
  saveCustomAssignments(childId,customs);
  localStorage.setItem(SHINDAN_2026_SEED_FLAG_KEY,'true');
 }catch(e){console.error('学習の診断対策課題の自動登録に失敗しました',e)}
}
seedShindan2026();
// ============================================================
// 学習の診断対策課題の自動登録・第2弾（壱凰のみ）
// 第1弾（seedShindan2026）とは別のフラグキーで管理する。
// 英語の文法（暗記カード・一問一答）、数学ドリル（円・確率／箱ひげ図）、
// 国語の漢文基礎（暗記シート・一問一答）の勉強タスク6件を登録する。
// 期限は第1弾と同じ2026-12-11。既存の課題には一切手を付けない。
// ============================================================
const SHINDAN_2026_B2_SEED_FLAG_KEY='stepup-seeded-shindan-2026-b2';
const SHINDAN_2026_B2_SEED_ITEMS=[
 {subject:'英語',title:'文法の暗記カード（仮定法・make＋A＋B・動名詞など）',material:'アプリ教材（英語 暗記カード）',progressType:'check'},
 {subject:'英語',title:'文法の一問一答（仮定法・make＋A＋B・動名詞など）',material:'アプリ教材（英語 一問一答）',progressType:'check'},
 {subject:'数学',title:'円と確率のドリル（円周角・確率の応用）',material:'アプリ教材（数学 ドリル）',progressType:'check'},
 {subject:'数学',title:'箱ひげ図のドリル',material:'アプリ教材（数学 ドリル）',progressType:'check'},
 {subject:'国語',title:'漢文の暗記シート',material:'アプリ教材（国語 暗記シート）',progressType:'check'},
 {subject:'国語',title:'漢文の一問一答',material:'アプリ教材（国語 一問一答）',progressType:'check'}
];
function seedShindan2026Batch2(){
 try{
  if(localStorage.getItem(SHINDAN_2026_B2_SEED_FLAG_KEY))return;
  const now=new Date().toISOString();
  const childId='iori';
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  const customs=getCustomAssignments(childId);
  SHINDAN_2026_B2_SEED_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   const entry={
    id:`${childId}-custom-shindan2026b2-${index+1}`,subject:def.subject,title:def.title,scope:'',
    deadline:SHINDAN_2026_DEADLINE,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:'',progressType:def.progressType,source:'shindan2026-b2-seed',
    material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   customs.push(entry);
   existingTitles.add(def.title);
  });
  saveCustomAssignments(childId,customs);
  localStorage.setItem(SHINDAN_2026_B2_SEED_FLAG_KEY,'true');
 }catch(e){console.error('学習の診断対策課題（第2弾）の自動登録に失敗しました',e)}
}
seedShindan2026Batch2();
// ============================================================
// 12月家庭学習の自動登録（壱凰のみ）
// 学校の「令和8年度 3年生家庭学習 12月予定表」の「家でやる」を、
// 提出日を期限とするカスタム課題として登録する（12/3分から16件）。
// 書き起こし正本は schedule_chu3_dec2026_homework.md、
// 提出日は「学校で出す」欄との対応づけによる（合算提出は3か所）。
// 既存の課題には一切手を付けない。実行済みかどうかは localStorage の
// フラグキーで管理し、同じタイトルの課題が既にある場合は入れない。
// ============================================================
const DEC2026_HOMEWORK_SEED_FLAG_KEY='stepup-seeded-dec2026-homework';
const DEC2026_HOMEWORK_SEED_ITEMS=[
 {subject:'理科',title:'新研究 理科⑨ P46〜55（提出12/4）',material:'新研究',progressType:'check',deadline:'2026-12-04'},
 {subject:'国語',title:'新研究 国語⑨ P50〜53（提出12/7）',material:'新研究',progressType:'check',deadline:'2026-12-07'},
 {subject:'国語',title:'新研究 国語⑩〜⑫ P54〜65（提出12/7）',material:'新研究',progressType:'check',deadline:'2026-12-07'},
 {subject:'数学',title:'スタディ 数学㉑〜㉔ P42〜49（提出12/8）',material:'スタディ',progressType:'check',deadline:'2026-12-08'},
 {subject:'理科',title:'スタディ 理科㉑〜㉔ P42〜49（提出12/9）',material:'スタディ',progressType:'check',deadline:'2026-12-09'},
 {subject:'国語',title:'スタディ 国語㉑〜㉔ P42〜49（提出12/10）',material:'スタディ',progressType:'check',deadline:'2026-12-10'},
 {subject:'英語',title:'スタディ 英語㉒〜㉕ P44〜51（提出12/11）',material:'スタディ',progressType:'check',deadline:'2026-12-11'},
 {subject:'社会',title:'スタディ 社会㉓ P46〜47（提出12/14）',material:'スタディ',progressType:'check',deadline:'2026-12-14'},
 {subject:'社会',title:'スタディ 社会㉔〜㉖ P48〜53（提出12/14）',material:'スタディ',progressType:'check',deadline:'2026-12-14'},
 {subject:'理科',title:'スタディ 理科㉕ P50〜51（提出12/15）',material:'スタディ',progressType:'check',deadline:'2026-12-15'},
 {subject:'国語',title:'スタディ 国語㉖ P52〜53（提出12/16）',material:'スタディ',progressType:'check',deadline:'2026-12-16'},
 {subject:'英語',title:'スタディ 英語㉖ P52〜53（提出12/17）',material:'スタディ',progressType:'check',deadline:'2026-12-17'},
 {subject:'社会',title:'スタディ 社会㉗ P54〜55（提出12/18）',material:'スタディ',progressType:'check',deadline:'2026-12-18'},
 {subject:'数学',title:'スタディ 数学㉕ P50〜51（提出12/21）',material:'スタディ',progressType:'check',deadline:'2026-12-21'},
 {subject:'数学',title:'スタディ 数学㉖〜㉗ P52〜55（提出12/21）',material:'スタディ',progressType:'check',deadline:'2026-12-21'},
 {subject:'理科',title:'スタディ 理科㉖ P52〜53（提出12/22）',material:'スタディ',progressType:'check',deadline:'2026-12-22'}
];
function seedDec2026Homework(){
 try{
  if(localStorage.getItem(DEC2026_HOMEWORK_SEED_FLAG_KEY))return;
  const now=new Date().toISOString();
  const childId='iori';
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  const customs=getCustomAssignments(childId);
  DEC2026_HOMEWORK_SEED_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   const entry={
    id:`${childId}-custom-dec2026hw-${index+1}`,subject:def.subject,title:def.title,scope:'',
    deadline:def.deadline,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:'',progressType:def.progressType,source:'dec2026-homework-seed',
    material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   customs.push(entry);
   existingTitles.add(def.title);
  });
  saveCustomAssignments(childId,customs);
  localStorage.setItem(DEC2026_HOMEWORK_SEED_FLAG_KEY,'true');
 }catch(e){console.error('12月家庭学習の自動登録に失敗しました',e)}
}
seedDec2026Homework();

// ============================================================
// 入試対策課題の自動登録（壱凰のみ）
// あいち情報専門学校の入試（2027-01-13・国語と数学）に向けた
// 入試対策セット（国語：漢字・語句カード／文法の一問一答／読解の予想問題、
// 数学：公式・解法の要点シート／入試ドリル）の勉強タスク9件を登録する。
// 冬休みにステップ1（基礎）→ステップ2（標準）→ステップ3（応用）と
// 前倒しで進める計画に合わせ、期限は段階別に分ける
// （ステップ1＝2026-12-27、ステップ2＝2026-12-29、ステップ3＝2026-12-31）。
// 年明けの仕上げ（予想問題の解き直し・総復習）は2027-01-12（試験前日）。
// 既存の課題には一切手を付けない。実行済みかどうかは localStorage の
// フラグキーで管理し、同じタイトルの課題が既にある場合は入れない。
// ============================================================
const NYUSHI_2027_SEED_FLAG_KEY='stepup-seeded-nyushi-2027';
const NYUSHI_2027_SEED_ITEMS=[
 {subject:'国語',title:'入試対策 国語 漢字・語句カード ステップ1 基礎',material:'アプリ教材（国語 暗記カード）',progressType:'check',deadline:'2026-12-27'},
 {subject:'数学',title:'入試対策 数学 公式シート＋ドリル ステップ1 基礎',material:'アプリ教材（数学 公式シート・ドリル）',progressType:'check',deadline:'2026-12-27'},
 {subject:'国語',title:'入試対策 国語 文法の一問一答 ステップ1〜2',material:'アプリ教材（国語 一問一答）',progressType:'check',deadline:'2026-12-29'},
 {subject:'国語',title:'入試対策 国語 読解 ステップ2 標準（説明文）',material:'アプリ教材（国語 読解の予想問題）',progressType:'check',deadline:'2026-12-29'},
 {subject:'数学',title:'入試対策 数学ドリル ステップ2 標準',material:'アプリ教材（数学 ドリル）',progressType:'check',deadline:'2026-12-29'},
 {subject:'国語',title:'入試対策 国語 読解 ステップ3 応用（小説）',material:'アプリ教材（国語 読解の予想問題）',progressType:'check',deadline:'2026-12-31'},
 {subject:'数学',title:'入試対策 数学ドリル ステップ3 応用',material:'アプリ教材（数学 ドリル）',progressType:'check',deadline:'2026-12-31'},
 {subject:'国語',title:'入試対策 仕上げ 国語 読解の解き直しと総復習',material:'アプリ教材（国語 読解の予想問題）',progressType:'check',deadline:'2027-01-12'},
 {subject:'数学',title:'入試対策 仕上げ 数学 ドリルの解き直しと総復習',material:'アプリ教材（数学 ドリル）',progressType:'check',deadline:'2027-01-12'}
];
function seedNyushi2027(){
 try{
  if(localStorage.getItem(NYUSHI_2027_SEED_FLAG_KEY))return;
  const now=new Date().toISOString();
  const childId='iori';
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  const customs=getCustomAssignments(childId);
  NYUSHI_2027_SEED_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   const entry={
    id:`${childId}-custom-nyushi2027-${index+1}`,subject:def.subject,title:def.title,scope:'',
    deadline:def.deadline,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:'',progressType:def.progressType,source:'nyushi2027-seed',
    material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   customs.push(entry);
   existingTitles.add(def.title);
  });
  saveCustomAssignments(childId,customs);
  localStorage.setItem(NYUSHI_2027_SEED_FLAG_KEY,'true');
 }catch(e){console.error('入試対策課題の自動登録に失敗しました',e)}
}
seedNyushi2027();

// ============================================================
// 模試問題（数学・11月全県模試対策）の自動登録（壱凰のみ）
// 赤城さんのInstagramリールで紹介されていた11月全県模試対策の
// 数学の問題を書き起こした教材ページ（大問6つ）の勉強タスク3件を登録する。
// 12月11日の実力テストに向け、前半（大問1〜3）・後半（大問4〜6）と
// 解き直しの3件に分け、期限はすべて2026-12-10（実力テスト前日）。
// 既存の課題には一切手を付けない。実行済みかどうかは localStorage の
// フラグキーで管理し、同じタイトルの課題が既にある場合は入れない。
// ============================================================
const AKAGI_2026_SEED_FLAG_KEY='stepup-seeded-akagi-2026';
const AKAGI_2026_SEED_ITEMS=[
 {subject:'数学',title:'模試問題（数学・11月）に挑戦しよう（大問1〜3）',material:'アプリ教材（数学 模試問題）',progressType:'check',deadline:'2026-12-10'},
 {subject:'数学',title:'模試問題（数学・11月）に挑戦しよう（大問4〜6）',material:'アプリ教材（数学 模試問題）',progressType:'check',deadline:'2026-12-10'},
 {subject:'数学',title:'模試問題（数学・11月）間違えた問題の解き直し',material:'アプリ教材（数学 模試問題）',progressType:'check',deadline:'2026-12-10'}
];
function seedAkagi2026(){
 try{
  if(localStorage.getItem(AKAGI_2026_SEED_FLAG_KEY))return;
  const now=new Date().toISOString();
  const childId='iori';
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  const customs=getCustomAssignments(childId);
  AKAGI_2026_SEED_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   const entry={
    id:`${childId}-custom-akagi2026-${index+1}`,subject:def.subject,title:def.title,scope:'',
    deadline:def.deadline,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:'',progressType:def.progressType,source:'akagi2026-seed',
    material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   customs.push(entry);
   existingTitles.add(def.title);
  });
  saveCustomAssignments(childId,customs);
  localStorage.setItem(AKAGI_2026_SEED_FLAG_KEY,'true');
 }catch(e){console.error('模試問題（数学・11月）の自動登録に失敗しました',e)}
}
seedAkagi2026();

// ============================================================
// 模試問題（数学・12月全県模試&実力テスト対策）の自動登録（壱凰のみ）
// 赤城さんのInstagramリールで紹介されていた12月全県模試&
// 実力テスト対策の数学の問題を書き起こした教材ページ（大問5つ）の
// 勉強タスク3件を登録する。前半（大問1〜2）・後半（大問3〜5）と
// 解き直しの3件に分け、期限はすべて2026-12-10（実力テスト前日）。
// 既存の課題には一切手を付けない。実行済みかどうかは localStorage の
// フラグキーで管理し、同じタイトルの課題が既にある場合は入れない。
// ============================================================
const AKAGI_DEC_2026_SEED_FLAG_KEY='stepup-seeded-akagi-dec-2026';
const AKAGI_DEC_2026_SEED_ITEMS=[
 {subject:'数学',title:'模試問題（数学・12月）に挑戦しよう（大問1〜2）',material:'アプリ教材（数学 模試問題）',progressType:'check',deadline:'2026-12-10'},
 {subject:'数学',title:'模試問題（数学・12月）に挑戦しよう（大問3〜5）',material:'アプリ教材（数学 模試問題）',progressType:'check',deadline:'2026-12-10'},
 {subject:'数学',title:'模試問題（数学・12月）間違えた問題の解き直し',material:'アプリ教材（数学 模試問題）',progressType:'check',deadline:'2026-12-10'}
];
function seedAkagiDec2026(){
 try{
  if(localStorage.getItem(AKAGI_DEC_2026_SEED_FLAG_KEY))return;
  const now=new Date().toISOString();
  const childId='iori';
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  const customs=getCustomAssignments(childId);
  AKAGI_DEC_2026_SEED_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   const entry={
    id:`${childId}-custom-akagidec2026-${index+1}`,subject:def.subject,title:def.title,scope:'',
    deadline:def.deadline,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:'',progressType:def.progressType,source:'akagi-dec2026-seed',
    material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   customs.push(entry);
   existingTitles.add(def.title);
  });
  saveCustomAssignments(childId,customs);
  localStorage.setItem(AKAGI_DEC_2026_SEED_FLAG_KEY,'true');
 }catch(e){console.error('模試問題（数学・12月）の自動登録に失敗しました',e)}
}
seedAkagiDec2026();
// ============================================================
// 冬休み課題の自動登録（中1・朔埜のみ）
// 令和8年度1年生冬休み課題プリントの12件を、期末対策シードと
// 同じ形のカスタム課題として登録する。期限・範囲・メモ・目標
// ページ数はプリントどおりに項目ごとに設定する。
// 実行済みかどうかは localStorage のフラグキーで管理し、
// 同じタイトルの課題が既にある場合は、その項目は入れない。
// ============================================================
const WINTER_2026_SAKUYA_SEED_FLAG_KEY='stepup-seeded-winter2026-sakuya';
const WINTER_2026_SAKUYA_SEED_ITEMS=[
 {subject:'国語',title:'ウインタースクール 国語',material:'ウインタースクール',scope:'補充ページなし。○つけまで',deadline:'2027-01-07',note:'1/7に課題テスト（範囲はウインタースクール）',progressType:'numeric',total:null},
 {subject:'数学',title:'ウインタースクール 数学',material:'ウインタースクール',scope:'補充ページP47まで全部。○つけまで',deadline:'2027-01-07',note:'1/7に課題テスト（範囲はウインタースクール）',progressType:'numeric',total:null},
 {subject:'社会',title:'ウインタースクール 社会',material:'ウインタースクール',scope:'補充ページなし。○つけまで',deadline:'2027-01-08',note:'1/8に課題テスト（範囲はウインタースクール）',progressType:'numeric',total:null},
 {subject:'理科',title:'ウインタースクール 理科',material:'ウインタースクール',scope:'補充ページP61まで（P62〜63はやらなくてよい）。○つけまで',deadline:'2027-01-08',note:'1/8に課題テスト（範囲はウインタースクール）',progressType:'numeric',total:null},
 {subject:'英語',title:'ウインタースクール 英語',material:'ウインタースクール',scope:'補充ページP14まで（P15はやらなくてよい）。○つけまで',deadline:'2027-01-08',note:'1/8に課題テスト（範囲はウインタースクール）',progressType:'numeric',total:null},
 {subject:'国語',title:'国語の学習',material:'国語の学習',scope:'p36・37、p51・52、p70〜p75、p92・93、p98・99',deadline:'2027-01-12',note:'職員室前の配付物ロッカーに提出',progressType:'numeric',total:14},
 {subject:'社会',title:'地理の学習ノート',material:'地理の学習ノート',scope:'P34まで○つけ（本誌P52〜P67を見てやる）',deadline:'2027-01-08',note:'職員室前の配布物ロッカーの上に提出',progressType:'numeric',total:null},
 {subject:'数学',title:'数学の友',material:'数学の友',scope:'〜P111（授業で点検していない分）、P148〜155',deadline:'2027-01-13',note:'各クラス1回目の数学の授業に提出（期限は仮）',progressType:'numeric',total:null},
 {subject:'理科',title:'理科の完全学習ノート（青ノート）',material:'理科の完全学習ノート',scope:'P30〜38、○つけまで',deadline:'2027-01-15',note:'教室の背面ロッカーの上に提出。早出しOK（担当の先生へ直接）。3学期の評価・学年末テスト範囲',progressType:'numeric',total:9},
 {subject:'英語',title:'音読練習 Unit5〜8',material:'タブレット',scope:'Unit5〜Unit8まで',deadline:'2027-01-31',note:'提出はなし。1月中に音読テストを実施予定（期限は仮）',progressType:'check'},
 {subject:'音楽',title:'音楽レポート（箏について調べよう）',material:'レポート用紙',scope:'A4一枚',deadline:'2027-01-07',note:'',progressType:'check'},
 {subject:'総合',title:'職業調べのプリント',material:'プリント',scope:'',deadline:'2027-01-07',note:'',progressType:'check'}
];
function seedWinter2026Sakuya(){
 try{
  // フラグが立っていても、冬課題が実際に入っていなければ入れ直す
  // （同期の上書き等で消えた端末でも進捗グラフが出るように。2026-12-16）
  const now=new Date().toISOString();
  const childId='sakuya';
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  const customs=getCustomAssignments(childId);
  let added=0;
  WINTER_2026_SAKUYA_SEED_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   added++;
   const entry={
    id:`sakuya-custom-winter2026-${index+1}`,subject:def.subject,title:def.title,scope:def.scope,
    deadline:def.deadline,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:def.note,progressType:def.progressType,source:'winter2026-seed',
    material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   if(def.progressType==='numeric'){entry.current=0;entry.total=def.total;entry.unit='ページ'}
   customs.push(entry);
   existingTitles.add(def.title);
  });
  if(added)saveCustomAssignments(childId,customs);
  localStorage.setItem(WINTER_2026_SAKUYA_SEED_FLAG_KEY,'true');
 }catch(e){console.error('冬休み課題の自動登録に失敗しました',e)}
}
seedWinter2026Sakuya();

// ============================================================
// 入試対策 日割りミッションの自動登録（壱凰のみ）
// あいち情報専門学校の入試（2027-01-13・国語と数学＋面接）に向け、
// 入試対策セット（数学ドリル単元1〜12／国語 漢字カード50枚／
// 文法一問一答30問／古典・漢文カード50枚／語彙カード50枚／
// 読解 大問一・大問二）と模試問題（11月・12月）を
// 2026-12-12から2027-01-12まで1日1件に割ったミッション31件を登録する
// （1/1は休みのため登録しない）。既存の入試対策ステップ課題・
// 模試問題の課題は消さず、その内訳として追加する。
// 実行済みかどうかは localStorage のフラグキーで管理し、
// 同じタイトルの課題が既にある場合は、その項目は入れない。
// ============================================================
const NYUSHI_MISSIONS_2026_SEED_FLAG_KEY='stepup-seeded-nyushi-missions-2026';
const NYUSHI_MISSIONS_2026_SEED_ITEMS=[
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元1「数の計算」＋国語 漢字カード1〜10',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-12'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元2「文字式の計算」＋どこスタ：文字式の計算（基礎確認→動画→問題）＋国語 漢字カード11〜20',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-13'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元3「展開と因数分解」＋どこスタ：展開と因数分解（基礎確認→動画→問題）＋国語 漢字カード21〜30',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-14'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元4「平方根」＋どこスタ：平方根（基礎確認→動画→問題）＋国語 漢字カード31〜40',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-15'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元5「方程式」(1)〜(4)＋どこスタ：方程式（基礎確認→動画→問題）＋国語 漢字カード41〜50',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-16'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元5「方程式」(5)(6)・単元6「関数」(1)(2)＋どこスタ：方程式・関数（基礎確認→動画→問題）＋国語 文法一問一答1〜6',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-17'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元6「関数」(3)〜(5)・単元7「図形」(1)＋どこスタ：関数・図形（基礎確認→動画→問題）＋国語 文法一問一答7〜12',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-18'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元7「図形」(2)〜(4)＋どこスタ：図形（基礎確認→動画→問題）＋国語 文法一問一答13〜18',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-19'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元8「確率・資料」(1)〜(3)＋どこスタ：確率・資料（基礎確認→動画→問題）＋国語 文法一問一答19〜24',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-20'},
 {subject:'数学・国語',title:'入試ミッション：数学 基礎・標準で間違えた問題の解き直し＋計算チェック＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 文法一問一答25〜30',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-21'},
 {subject:'数学・国語',title:'入試ミッション：数学 解き直しの続き（2回目）＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 古典カード1〜10（古典まとめシート古文編を見てから）',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-22'},
 {subject:'数学・国語',title:'入試ミッション：数学・国語 基礎の総点検（漢字・文法で間違えた分と印のついた問題）＋数学 公式シートの確認＋どこスタ：間違えた単元（基礎確認→動画→問題）',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-23'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元9「関数の応用」＋どこスタ：関数の応用（基礎確認→動画→問題）＋国語 読解 大問一（説明文）問1〜3',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-24'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元10「図形の応用」＋どこスタ：図形の応用（基礎確認→動画→問題）＋国語 読解 大問一 問4〜6と答え合わせ',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-25'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元11「文章題・規則性」(1)〜(4)＋どこスタ：文章題・規則性（基礎確認→動画→問題）＋国語 読解 大問二（小説）問1〜3',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-26'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル 単元11「文章題・規則性」(5)・単元12「確率の応用」(1)(2)＋どこスタ：文章題・確率の応用（基礎確認→動画→問題）＋国語 読解 大問二 問4〜5と答え合わせ',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-27'},
 {subject:'数学・国語',title:'入試ミッション：模試問題（11月）大問1〜3を時間を計って＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 古典カード11〜20',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-28'},
 {subject:'数学・国語',title:'入試ミッション：模試問題（11月）大問4〜6を時間を計って＋答え合わせ＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 古典カード21〜30（古典まとめシート漢文編を見てから）',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-29'},
 {subject:'数学・国語',title:'入試ミッション：模試問題（11月）間違えた問題の解き直し＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 古典カード31〜40',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-30'},
 {subject:'国語',title:'入試ミッション：軽く 国語 語彙カード1〜10だけ（語彙まとめシートを見ながら）',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2026-12-31'},
 {subject:'数学・国語',title:'入試ミッション：模試問題（12月）大問1〜2を時間を計って＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 古典カード41〜50',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2027-01-02'},
 {subject:'数学・国語',title:'入試ミッション：模試問題（12月）大問3〜5を時間を計って＋答え合わせ＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 語彙カード11〜20',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2027-01-03'},
 {subject:'数学・国語',title:'入試ミッション：模試問題（12月）間違えた問題の解き直し＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 語彙カード21〜30',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2027-01-04'},
 {subject:'数学・国語',title:'入試ミッション：数学ドリル全範囲から間違えた問題の解き直し＋計算チェック＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 語彙カード31〜40',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2027-01-05'},
 {subject:'数学・国語',title:'入試ミッション：弱い単元の集中復習（印の多いところ）＋どこスタ：弱い単元（基礎確認→動画→問題）＋国語 読解で間違えた問題の解き直し',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2027-01-06'},
 {subject:'数学・国語',title:'入試ミッション：数学 間違えた問題の総復習①＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 語彙カード41〜50＋漢字・文法で間違えた分の最終確認',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2027-01-07'},
 {subject:'数学・国語',title:'入試ミッション：数学 間違えた問題の総復習②＋公式シートの見直し＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 読解の解き直し',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2027-01-08'},
 {subject:'その他',title:'入試ミッション：面接練習①（面接対策ページを見て、志望動機・自己PRを声に出す）＋数学 計算チェック＋どこスタ：間違えた単元（基礎確認→動画→問題）',material:'入試の準備',progressType:'check',deadline:'2027-01-09'},
 {subject:'数学・国語',title:'入試ミッション：通し演習（時間を計って数学＋国語）',material:'アプリ教材（入試対策）',progressType:'check',deadline:'2027-01-10'},
 {subject:'その他',title:'入試ミッション：面接練習②（面接対策ページを見て、志望動機・自己PRを声に出す）＋間違えた問題の最終確認',material:'入試の準備',progressType:'check',deadline:'2027-01-11'},
 {subject:'その他',title:'入試ミッション：前日 軽く見直し＋持ち物の準備',material:'入試の準備',progressType:'check',deadline:'2027-01-12'}
];
function seedNyushiMissions2026(){
 try{
  if(localStorage.getItem(NYUSHI_MISSIONS_2026_SEED_FLAG_KEY))return;
  const now=new Date().toISOString();
  const childId='iori';
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  const customs=getCustomAssignments(childId);
  NYUSHI_MISSIONS_2026_SEED_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   const entry={
    id:`${childId}-custom-nyushimissions2026-${index+1}`,subject:def.subject,title:def.title,scope:'',
    deadline:'2027-01-12',missionDate:def.deadline,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:'',progressType:def.progressType,source:'nyushi-missions2026-seed',
    material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   customs.push(entry);
   existingTitles.add(def.title);
  });
  saveCustomAssignments(childId,customs);
  localStorage.setItem(NYUSHI_MISSIONS_2026_SEED_FLAG_KEY,'true');
 }catch(e){console.error('入試対策 日割りミッションの自動登録に失敗しました',e)}
}
// ------------------------------------------------------------
// update63: 国語ミッションへの古典・語彙カード組み込みに伴う書き換え
// 既に登録済みのミッションのうち、下記の日付で未完了のものだけ、
// タイトルを新しい計画（漢字・文法の2周目→古典・語彙カード1周、
// 漢字・文法は間違えた分中心＋最終確認）に書き換える。
// 完了済みと、今日12/12以前の分は触らない。何度実行しても同じ
// 結果になるよう、毎回の読み込み時に判定する（同期で旧タイトルが
// 戻ってきても直る）。seed登録より先に実行し、新タイトルで
// 重複防止が効くようにする。
// ------------------------------------------------------------
const NYUSHI_MISSIONS_2026_REVISED_TITLES={
 '2026-12-22':'入試ミッション：数学 解き直しの続き（2回目）＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 古典カード1〜10（古典まとめシート古文編を見てから）',
 '2026-12-23':'入試ミッション：数学・国語 基礎の総点検（漢字・文法で間違えた分と印のついた問題）＋数学 公式シートの確認＋どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2026-12-28':'入試ミッション：模試問題（11月）大問1〜3を時間を計って＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 古典カード11〜20',
 '2026-12-29':'入試ミッション：模試問題（11月）大問4〜6を時間を計って＋答え合わせ＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 古典カード21〜30（古典まとめシート漢文編を見てから）',
 '2026-12-30':'入試ミッション：模試問題（11月）間違えた問題の解き直し＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 古典カード31〜40',
 '2026-12-31':'入試ミッション：軽く 国語 語彙カード1〜10だけ（語彙まとめシートを見ながら）',
 '2027-01-02':'入試ミッション：模試問題（12月）大問1〜2を時間を計って＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 古典カード41〜50',
 '2027-01-03':'入試ミッション：模試問題（12月）大問3〜5を時間を計って＋答え合わせ＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 語彙カード11〜20',
 '2027-01-04':'入試ミッション：模試問題（12月）間違えた問題の解き直し＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 語彙カード21〜30',
 '2027-01-05':'入試ミッション：数学ドリル全範囲から間違えた問題の解き直し＋計算チェック＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 語彙カード31〜40',
 '2027-01-07':'入試ミッション：数学 間違えた問題の総復習①＋どこスタ：間違えた単元（基礎確認→動画→問題）＋国語 語彙カード41〜50＋漢字・文法で間違えた分の最終確認'
};

// update94: 入試ミッションの期限は1日ごとに切らず、入試前日（1/12）までにする。
// 日割りは missionDate に残し、今日のミッション表示と進み具合の判定に使う。
function migrateNyushiMissionDeadlines(){
 try{
  const customs=getCustomAssignments('iori');
  let changed=false;
  customs.forEach(entry=>{
   if(!entry||!entry.title||!entry.title.startsWith('入試ミッション：'))return;
   if(!entry.missionDate&&entry.deadline&&entry.deadline<'2027-01-12'){
    entry.missionDate=entry.deadline;entry.deadline='2027-01-12';changed=true;
   }
  });
  if(changed)saveCustomAssignments('iori',customs);
 }catch(e){console.error('入試ミッション期限の移行に失敗しました',e)}
}
migrateNyushiMissionDeadlines();
function migrateNyushiMissions2026Titles(){
 try{
  const childId='iori';
  const customs=getCustomAssignments(childId);
  let changed=false;
  customs.forEach(entry=>{
   if(!entry||!entry.title||!entry.title.startsWith('入試ミッション：'))return;
   const revised=NYUSHI_MISSIONS_2026_REVISED_TITLES[entry.missionDate||entry.deadline];
   if(!revised||entry.title===revised)return;
   if(entry.done===true||entry.status==='completed')return;
   entry.title=revised;
   entry.updatedAt=new Date().toISOString();
   changed=true;
  });
  if(changed)saveCustomAssignments(childId,customs);
 }catch(e){console.error('入試ミッションの書き換えに失敗しました',e)}
}
// ------------------------------------------------------------
// update65: 毎日のミッションへの「どこスタ」の流れ組み込み
// どこスタは動画授業と問題冊子を併用する教材のため、単なる
// 「復習」ではなく、その日の数学単元に結びつけた
// 「どこスタ：○○（基礎確認→動画→問題）」の形で入れる。
// ①基礎の確認と重要項目のピックアップ → ②該当の動画授業を
// 確認 → ③問題冊子にトライ、という流れ。進め方は
// study/memo_chu3_nyushi_math_dokosuta.html にまとめてある。
// 対象は下記の日付対応表にある26日（12/13〜12/30、1/2〜1/9）。
// 除外日: 12/12（今日の分）、12/31（軽い日）、1/10（通し演習）、
// 1/11（面接練習②＋最終確認）、1/12（前日）。
// 既存端末の書き換えは次の3通りを冪等に行う。
//  - update63適用後の旧タイトル（どこスタなし）→ 国語分の直前
//    （「＋国語」の前）に挿入。国語分が分かれていない日
//    （12/23、1/9）は末尾に追加する。
//  - update64の「どこスタ復習10分」入りタイトル（未アップロード
//    のため通常は存在しない）→ 新しい表記に置き換える。
//  - 既に新しい表記が入っている → 何もしない。
// 完了済みと12/12以前の分は触らない。update63の書き換えの後、
// seed登録より先に実行し、新タイトルで重複防止が効くように
// する。update63の書き換え先タイトルにも新しい表記を含めて
// あるため、両方の書き換えが競合しない。
// ------------------------------------------------------------
const NYUSHI_MISSIONS_2026_DOKOSUTA_SEGMENTS={
 '2026-12-13':'どこスタ：文字式の計算（基礎確認→動画→問題）',
 '2026-12-14':'どこスタ：展開と因数分解（基礎確認→動画→問題）',
 '2026-12-15':'どこスタ：平方根（基礎確認→動画→問題）',
 '2026-12-16':'どこスタ：方程式（基礎確認→動画→問題）',
 '2026-12-17':'どこスタ：方程式・関数（基礎確認→動画→問題）',
 '2026-12-18':'どこスタ：関数・図形（基礎確認→動画→問題）',
 '2026-12-19':'どこスタ：図形（基礎確認→動画→問題）',
 '2026-12-20':'どこスタ：確率・資料（基礎確認→動画→問題）',
 '2026-12-21':'どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2026-12-22':'どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2026-12-23':'どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2026-12-24':'どこスタ：関数の応用（基礎確認→動画→問題）',
 '2026-12-25':'どこスタ：図形の応用（基礎確認→動画→問題）',
 '2026-12-26':'どこスタ：文章題・規則性（基礎確認→動画→問題）',
 '2026-12-27':'どこスタ：文章題・確率の応用（基礎確認→動画→問題）',
 '2026-12-28':'どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2026-12-29':'どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2026-12-30':'どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2027-01-02':'どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2027-01-03':'どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2027-01-04':'どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2027-01-05':'どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2027-01-06':'どこスタ：弱い単元（基礎確認→動画→問題）',
 '2027-01-07':'どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2027-01-08':'どこスタ：間違えた単元（基礎確認→動画→問題）',
 '2027-01-09':'どこスタ：間違えた単元（基礎確認→動画→問題）'
};
function migrateNyushiMissions2026DokosutaTitles(){
 try{
  const childId='iori';
  const customs=getCustomAssignments(childId);
  let changed=false;
  customs.forEach(entry=>{
   if(!entry||!entry.title||!entry.title.startsWith('入試ミッション：'))return;
   const segment=NYUSHI_MISSIONS_2026_DOKOSUTA_SEGMENTS[entry.deadline];
   if(!segment)return;
   if(entry.done===true||entry.status==='completed')return;
   if(entry.title.includes(segment))return;
   if(entry.title.includes('どこスタ復習10分')){
    entry.title=entry.title.replace('どこスタ復習10分',segment);
   }else{
    const idx=entry.title.indexOf('＋国語');
    entry.title=idx>=0
     ?entry.title.slice(0,idx)+'＋'+segment+entry.title.slice(idx)
     :entry.title+'＋'+segment;
   }
   entry.updatedAt=new Date().toISOString();
   changed=true;
  });
  if(changed)saveCustomAssignments(childId,customs);
 }catch(e){console.error('入試ミッションへのどこスタの組み込みに失敗しました',e)}
}
migrateNyushiMissions2026Titles();
migrateNyushiMissions2026DokosutaTitles();
seedNyushiMissions2026();

// ============================================================
// 冬休み課題の自動登録（壱凰のみ）
// 令和8年度 3年生 冬休み課題（2026-12-14に母親から写真で受領、
// 転記は goals/step-up-family-study-plan-app/files/
// winter_chu3_assignments_2026.md）を課題表の1行＝1件で18件登録する。
// 提出は原則2027-01-07（冬休み明けに学年末テストがあり、
// その範囲もこの課題に入っている）。
// 技術のちらし作りは提出日が課題表で空欄のため、期限2027-01-07で
// 仮置きし、メモに「提出日は要確認」と明記する。
// 実行済みかどうかは localStorage のフラグキーで管理し、
// 同じタイトルの課題が既にある場合は、その項目は入れない。
// ============================================================
const WINTER_2026_IORI_SEED_FLAG_KEY='stepup-seeded-winter2026-iori';
const WINTER_2026_IORI_SEED_ITEMS=[
 {subject:'国語',title:'冬休み課題：国語 スタディ㉗〜㉚ P54〜61',material:'スタディ',scope:'',deadline:'2027-01-07',note:'1/7提出。担任へ',progressType:'numeric',total:8},
 {subject:'国語',title:'冬休み課題：国語 新研究 即効チェック①〜⑥ P160〜165',material:'新研究',scope:'',deadline:'2027-01-07',note:'1/7提出。担任へ',progressType:'numeric',total:6},
 {subject:'国語',title:'冬休み課題：国語 毎日続ける10問漢字 P34〜39',material:'毎日続ける10問漢字',scope:'',deadline:'2027-01-07',note:'1/7提出。係がまとめて職員室前ロッカー上へ',progressType:'numeric',total:6},
 {subject:'国語',title:'冬休み課題：国語 国語の学習 P126〜146',material:'国語の学習',scope:'',deadline:'2027-01-07',note:'1/7提出。係がまとめて職員室前ロッカー上へ',progressType:'numeric',total:21},
 {subject:'社会',title:'冬休み課題：社会 スタディ㉘ P56,57',material:'スタディ',scope:'',deadline:'2027-01-07',note:'1/7提出。担任へ',progressType:'numeric',total:2},
 {subject:'社会',title:'冬休み課題：社会 新研究 即効チェック①〜④ P166〜173',material:'新研究',scope:'',deadline:'2027-01-07',note:'1/7提出。担任へ',progressType:'numeric',total:8},
 {subject:'社会',title:'冬休み課題：社会 公民の学習 本誌P50〜61・ノートP26〜31',material:'公民の学習',scope:'本誌P50〜61、ノートP26〜31',deadline:'2027-01-07',note:'1/7提出。ノートで係が集めて教科担当へ',progressType:'numeric',total:18},
 {subject:'数学',title:'冬休み課題：数学 数友 P100〜121',material:'数友',scope:'',deadline:'2027-01-07',note:'1/7提出。係が集めて教科担当へ',progressType:'numeric',total:22},
 {subject:'数学',title:'冬休み課題：数学 新研究 ㉔〜㉗ P124〜143',material:'新研究',scope:'',deadline:'2027-01-07',note:'1/7提出。担任へ',progressType:'numeric',total:20},
 {subject:'理科',title:'冬休み課題：理科 スタディ㉗㉘ P54〜57',material:'スタディ',scope:'',deadline:'2027-01-07',note:'1/7提出。担任へ',progressType:'numeric',total:4},
 {subject:'理科',title:'冬休み課題：理科 新研究 即効チェック①〜⑥ P166〜177',material:'新研究',scope:'',deadline:'2027-01-07',note:'1/7提出。担任へ',progressType:'numeric',total:12},
 {subject:'理科',title:'冬休み課題：理科 評価プリント⑩',material:'評価プリント',scope:'',deadline:'2027-01-07',note:'1/7提出。係が集めて教科担当へ',progressType:'check'},
 {subject:'英語',title:'冬休み課題：英語 ジョイフルワーク P84〜99',material:'ジョイフルワーク',scope:'',deadline:'2027-01-07',note:'1/7提出。係が集めて教科担当へ',progressType:'numeric',total:16},
 {subject:'英語',title:'冬休み課題：英語 スタディ㉗〜㉚ P54〜61',material:'スタディ',scope:'',deadline:'2027-01-07',note:'1/7提出。担任へ',progressType:'numeric',total:8},
 {subject:'英語',title:'冬休み課題：英語 新研究 即効チェック①〜⑥ P160〜165',material:'新研究',scope:'',deadline:'2027-01-07',note:'1/7提出。担任へ',progressType:'numeric',total:6},
 {subject:'音楽',title:'冬休み課題：音楽 「能」についてレポートA4一枚',material:'レポート用紙',scope:'A4一枚',deadline:'2027-01-07',note:'1/7提出。係が集めて教科担当へ',progressType:'check'},
 {subject:'音楽',title:'冬休み課題：音楽 アルトリコーダー「ふるさと」練習',material:'アルトリコーダー',scope:'テスト有り',deadline:'2027-01-07',note:'テスト有り',progressType:'check'},
 {subject:'技術',title:'冬休み課題：技術 ちらし作り',material:'skymenu',scope:'詳細はskymenuの発表ノートを参照',deadline:'2027-01-07',note:'提出日は要確認（課題表では空欄。期限は仮置き）',progressType:'check'}
];
function seedWinter2026Iori(){
 try{
  // フラグが立っていても、冬課題が実際に入っていなければ入れ直す
  // （同期の上書き等で消えた端末でも進捗グラフが出るように。2026-12-16）
  const now=new Date().toISOString();
  const childId='iori';
  const existingTitles=new Set(ProgressEngine.getAll(childId).map(it=>it.title));
  const customs=getCustomAssignments(childId);
  let added=0;
  WINTER_2026_IORI_SEED_ITEMS.forEach((def,index)=>{
   if(existingTitles.has(def.title))return;
   added++;
   const entry={
    id:`iori-custom-winter2026-${index+1}`,subject:def.subject,title:def.title,scope:def.scope,
    deadline:def.deadline,category:'',status:'not-started',done:false,
    progress:'',remaining:'',note:def.note,progressType:def.progressType,source:'winter2026-iori-seed',
    material:def.material,pageStart:null,pageEnd:null,problemRange:'',priority:'normal',
    updatedAt:now,createdAt:now
   };
   if(def.progressType==='numeric'){entry.current=0;entry.total=def.total;entry.unit='ページ'}
   customs.push(entry);
   existingTitles.add(def.title);
  });
  if(added)saveCustomAssignments(childId,customs);
  localStorage.setItem(WINTER_2026_IORI_SEED_FLAG_KEY,'true');
 }catch(e){console.error('冬休み課題の自動登録に失敗しました',e)}
}
seedWinter2026Iori();
function openAssignments(){assignmentForm.classList.add('hidden');materialForm.classList.add('hidden');renderAssignments();populateAssignmentMaterialList();renderMaterials();show(assignmentsScreen)}
// 既存教材(教材ページのdefaultMaterials+保存済み教材)から候補一覧を作る。一覧にない場合は自由入力可。
function populateAssignmentMaterialList(){
 const dl=document.querySelector('#assignmentMaterialList');
 if(!dl)return;
 const names=new Set((defaultMaterials[current]||[]).map(m=>m.name));
 getMaterials().forEach(m=>names.add(m.name));
 dl.innerHTML=[...names].map(n=>`<option value="${escapeHtml(n)}">`).join('');
}
openAssignmentBtn.onclick=openAssignments;assignmentBack.onclick=()=>show(mission);addAssignmentBtn.onclick=()=>{
 const isHidden=assignmentForm.classList.toggle('hidden');
 if(!isHidden){
  requestAnimationFrame(()=>{
   assignmentForm.scrollIntoView({behavior:'smooth',block:'start'});
   document.querySelector('#newAssignmentName')?.focus({preventScroll:true});
  });
 }
};
document.querySelector('#newAssignmentType')?.addEventListener('change',(e)=>{
 const numericFields=document.querySelector('#newAssignmentNumericFields');
 const statusField=document.querySelector('#newAssignmentStatusField');
 const isNumeric=e.target.value==='numeric',isStatus=e.target.value==='status';
 numericFields?.classList.toggle('hidden',!isNumeric);
 statusField?.classList.toggle('hidden',!isStatus);
});

// Sprint 13: 朔埜の夏休み課題（初期データ。移行処理でcustomItemsに反映済み）
const sakuyaSummerDefaults=[
 {id:7001,subject:'国語',name:'国語語句学習',scope:'P41〜55（○つけ直しまで）',deadline:'9月2日',progress:'',done:false},
 {id:7002,subject:'国語',name:'作文または説明文',scope:'',deadline:'別紙参照',progress:'',done:false},
 {id:7003,subject:'国語',name:'漢字スキル・漢字ノート',scope:'漢字スキル P20まで、漢字ノート10ページ',deadline:'9月最初の授業',progress:'',done:false},
 {id:7004,subject:'国語',name:'習字（自由参加）',scope:'',deadline:'',progress:'',done:false},
 {id:7005,subject:'数学',name:'数学の友',scope:'P32〜47、P146〜147',deadline:'8月25日',progress:'',done:false},
 {id:7006,subject:'理科',name:'自由研究',scope:'',deadline:'8月25日',progress:'',done:false},
 {id:7007,subject:'英語',name:'繰り返し語順トレーニング',scope:'P10〜14',deadline:'8月25日',progress:'',done:false},
 {id:7008,subject:'英語',name:'小学英単語',scope:'P5〜16',deadline:'8月25日',progress:'',done:false},
 {id:7009,subject:'家庭科',name:'ハンドノート',scope:'P4〜9、P30〜35',deadline:'7月30日',progress:'',done:false},
 {id:7010,subject:'家庭科',name:'今の私にできること',scope:'プリント片面1枚',deadline:'8月25日',progress:'',done:false},
 {id:7011,subject:'技術',name:'木工作品 アイデアスケッチ',scope:'',deadline:'2学期最初の授業',progress:'',done:false},
 {id:7012,subject:'音楽',name:'雅楽について調べる',scope:'A4レポート1枚',deadline:'9月1日',progress:'',done:false},
 {id:7013,subject:'音楽',name:'アルトリコーダー「喜びの歌」の練習',scope:'',deadline:'',progress:'',done:false},
 {id:7014,subject:'音楽',name:'合唱コンクール曲を5回聴く',scope:'自分のクラスの曲',deadline:'',progress:'',done:false},
 {id:7015,subject:'総合',name:'Keynote下書き',scope:'',deadline:'7月30日',progress:'',done:false},
 {id:7016,subject:'総合',name:'防災レポート',scope:'',deadline:'8月25日',progress:'',done:false}
];

// Sprint 7: always-visible navigation shortcuts (Sprint 20でホームのquick-actionsは削除。要素が無ければ何もしない)
document.querySelector('#quickPlanner')?.addEventListener('click',openPlanner);
document.querySelector('#quickAssignments')?.addEventListener('click',openAssignments);
document.querySelector('#quickMaterials')?.addEventListener('click',openMaterials);
document.querySelector('#quickGrowth')?.addEventListener('click',openGrowth);
document.querySelector('#quickCalendar')?.addEventListener('click',openCalendar);
saveAssignmentBtn.onclick=()=>{
 const name=document.querySelector('#newAssignmentName')?.value.trim();
 const subject=document.querySelector('#newAssignmentSubject')?.value.trim()||'';
 const deadlineRaw=document.querySelector('#newAssignmentDeadline')?.value||'';
 // 必須項目チェック：教科・課題名・提出期限
 if(!name||!subject||!deadlineRaw){
  showDeadlineSaveStatus('教科・課題名・提出期限は必須です');
  return;
 }
 const type=document.querySelector('#newAssignmentType')?.value||'check';
 const note=document.querySelector('#newAssignmentNote')?.value.trim()||'';
 // Sprint 66: 詳細項目(既存データにも安全に追加できるよう、無指定ならnull/空文字にする)
 const material=document.querySelector('#newAssignmentMaterial')?.value.trim()||'';
 const pageStartRaw=document.querySelector('#newAssignmentPageStart')?.value;
 const pageEndRaw=document.querySelector('#newAssignmentPageEnd')?.value;
 const problemRange=document.querySelector('#newAssignmentProblemRange')?.value.trim()||'';
 const priority=document.querySelector('#newAssignmentPriority')?.value||'normal';
 const now=new Date().toISOString();
 const customs=getCustomAssignments(current);
 const newId=`${current}-custom-manual-${Date.now()}`;
 const entry={
  id:newId,subject,title:name,scope:'',deadline:deadlineRaw||'',category:'',
  status:'not-started',done:false,progress:'',remaining:'',note,progressType:type,
  source:'manual',
  material,
  pageStart:pageStartRaw!==''&&pageStartRaw!=null?Number(pageStartRaw):null,
  pageEnd:pageEndRaw!==''&&pageEndRaw!=null?Number(pageEndRaw):null,
  problemRange,priority,updatedAt:now,createdAt:now
 };
 if(type==='numeric'){
  entry.current=Number(document.querySelector('#newAssignmentCurrent')?.value)||0;
  entry.total=Math.max(1,Number(document.querySelector('#newAssignmentTotal')?.value)||1);
  entry.unit=document.querySelector('#newAssignmentUnit')?.value.trim()||'ページ';
 }else if(type==='status'){
  entry.progress=document.querySelector('#newAssignmentStatus')?.value||'未着手';
 }
 customs.push(entry);
 saveCustomAssignments(current,customs);
 // 「今日の計画にも追加する」がチェックされていれば、customTasksへも反映する
 const addToPlan=document.querySelector('#newAssignmentAddToPlan')?.checked;
 if(addToPlan){
  const planStart=document.querySelector('#newAssignmentPlanStart')?.value||'19:00';
  const planDuration=Number(document.querySelector('#newAssignmentPlanDuration')?.value)||30;
  addAssignmentToTodayPlan(newId,name,planStart,planDuration,{pageStart:entry.pageStart,pageEnd:entry.pageEnd,problemRange});
 }
 document.querySelector('#newAssignmentName').value='';
 document.querySelector('#newAssignmentSubject').value='';
 document.querySelector('#newAssignmentDeadline').value='';
 document.querySelector('#newAssignmentNote').value='';
 document.querySelector('#newAssignmentMaterial').value='';
 document.querySelector('#newAssignmentPageStart').value='';
 document.querySelector('#newAssignmentPageEnd').value='';
 document.querySelector('#newAssignmentProblemRange').value='';
 document.querySelector('#newAssignmentAddToPlan').checked=false;
 document.querySelector('#newAssignmentPlanFields').classList.add('hidden');
 assignmentForm.classList.add('hidden');
 showDeadlineSaveStatus(addToPlan?'提出物を追加し、今日の計画にも入れました':'提出物を追加しました');
 renderAssignments();
 render();
};
document.querySelector('#newAssignmentAddToPlan')?.addEventListener('change',(e)=>{
 document.querySelector('#newAssignmentPlanFields').classList.toggle('hidden',!e.target.checked);
});

function autoStepMessage(){
 const saved=JSON.parse(localStorage.getItem(key())||'{}'),tasks=activeTasks(),checks=saved.checks||{},done=Object.values(checks).filter(Boolean).length;
 if(!done)return '最初の一つに取り組む準備ができた。';
 if(done===tasks.length)return '予定したミッションを最後までやり切った。';
 const completed=tasks.find((t,i)=>checks[i]);
 return completed?`${completed[1]}に取り組み、今日の一歩を進めた。`:`${done}個のミッションを完了した。`;
}

// Replace the Sprint 5 generator with deadline-aware planning.
generatePlanBtn.onclick=()=>{
 const total=Number(planMinutes.value),session=Number(sessionMinutes.value),rest=Number(breakMinutes.value);let clock=toMinutes(planStart.value),remaining=total,result=[];
 const busy=mergedBusyPeriods(dateKey(TODAY),current);
 if(includeMorning.checked){clock=avoidBusyPeriods(clock,30,busy);result.push([asTime(clock),'朝活：英単語・丸付け','30分']);clock+=40}
 const assignments=getAssignments().filter(a=>a.current<a.total).sort((a,b)=>daysLeft(a.deadline)-daysLeft(b.deadline));
 const materials=getMaterials().filter(x=>!x.done);
 const queue=assignments.map(a=>({name:a.name,target:`今日の目安 ${dailyTarget(a)}／期限まで${daysLeft(a.deadline)}日`}));
 materials.forEach(m=>{if(!queue.some(q=>q.name===m.name))queue.push({name:m.name,target:m.note||'復習'})});
 // どこスタの復習候補(間違い直し・新研究関連ページ確認)を、教材の後・苦手/発展の前という
 // 優先位置に確実に含まれるよう、キューの末尾ではなく既存項目の直後(苦手学習より前)に挿入する
 const dokosutaQueueItems=createTomorrowPlan(current).filter(it=>it.category==='dokosuta-review'||it.category==='dokosuta-research-link').map(it=>({name:it.title,target:it.remaining,minutesHint:it.minutes}));
 queue.splice(Math.min(queue.length,4),0,...dokosutaQueueItems);
 // 家庭教師 数学Day：最小番号の未完了1件だけを候補に含める(10件まとめては出さない)
 const tutorMathQueueItems=createTomorrowPlan(current).filter(it=>it.assignmentId&&String(it.assignmentId).startsWith('iori-custom-tutor-math-day-')).map(it=>({name:it.title,target:it.remaining}));
 if(tutorMathQueueItems.length&&!queue.some(q=>q.name===tutorMathQueueItems[0].name))queue.splice(Math.min(queue.length,2),0,...tutorMathQueueItems);
 let idx=0;
 while(remaining>0&&queue.length){const item=queue[idx%queue.length],duration=Math.min(item.minutesHint||session,remaining);clock=avoidBusyPeriods(clock,duration,busy);result.push([asTime(clock),`${item.name}（${item.target}）`,`${duration}分`]);clock+=duration;remaining-=duration;idx++;if(remaining>0)clock+=rest;if(idx===Math.ceil(queue.length/2)&&remaining>=30)clock+=45}
 if(hasTutor.checked){clock=avoidBusyPeriods(clock,60,busy);result.push([asTime(clock),'家庭教師の授業','60分']);clock+=70}
 if(includeExercise.checked){clock=avoidBusyPeriods(clock,30,busy);result.push([asTime(clock),'筋トレ・運動','30分']);clock+=40}
 clock=avoidBusyPeriods(clock,20,busy);
 result.push([asTime(clock),'丸付け・今日のStep Up','20分']);generatedPlan=result;
 planPreview.innerHTML=result.map((t,i)=>`<article><b>${String(i+1).padStart(2,'0')}</b><time>${t[0]}</time><span><strong>${t[1]}</strong><small>${t[2]}</small></span></article>`).join('');applyPlanBtn.disabled=false;
};

const oldRenderFamily=renderFamily;
renderFamily=function(){oldRenderFamily();const a=childSummary('iori'),b=childSummary('sakuya');const am=getMaterialsFor('iori'),bm=getMaterialsFor('sakuya');const ca=getCoachMessage('iori'),cb=getCoachMessage('sakuya');familyInsights.innerHTML=`<article><small>壱凰・今週の積み重ね</small><b>${a.done?3:1}日</b><p>本人の昨日までの積み重ねを表示しています。</p></article><article><small>朔埜・今週の積み重ね</small><b>${b.done?3:1}日</b><p>本人の昨日までの積み重ねを表示しています。</p></article><article><small>今日完了した教材・ミッション</small><b>${am.filter(x=>x.done).length+a.done}件 / ${bm.filter(x=>x.done).length+b.done}件</b><p>壱凰 / 朔埜。それぞれの進み具合です。</p></article><section class="family-ai-report"><small>PARENT AI REPORT</small><h3>保護者へのAIレポート</h3><div class="parent-coach-grid"><article><b>壱凰</b><p>${ca.good}<br>声かけ：『次は${ca.next.replace('を、まず20分だけ進めよう。終わったら休憩して、できた所にチェックを付けよう。','から始めよう')}』</p></article><article><b>朔埜</b><p>${cb.good}<br>声かけ：『次は${cb.next.replace('を、まず20分だけ進めよう。終わったら休憩して、できた所にチェックを付けよう。','から始めよう')}』</p></article></div></section>`};
function getMaterialsFor(id){
 const saved=JSON.parse(localStorage.getItem('stepup-materials-'+id)||'null');
 if(saved)return id==='sakuya'&&Array.isArray(saved)?saved.filter(x=>!isSakuyaSummerMaterial(x)):saved;
 const list=defaultMaterials[id].map((x,i)=>({...x,id:`${id}-material-${i}`,done:false}));
 localStorage.setItem('stepup-materials-'+id,JSON.stringify(list));
 return list;
}


// Sprint 8: microphone report and local AI coach
const quickVoice=document.querySelector('#quickVoice');
const voiceCoach=document.querySelector('#voiceCoach');
const voiceStart=document.querySelector('#voiceStart');
const voiceStatus=document.querySelector('#voiceStatus');
const voiceTranscript=document.querySelector('#voiceTranscript');
const voiceAnalyze=document.querySelector('#voiceAnalyze');
const voiceClear=document.querySelector('#voiceClear');
const voiceResult=document.querySelector('#voiceResult');
const micTestBtn=document.querySelector('#micTestBtn');
const micDiagnosticResult=document.querySelector('#micDiagnosticResult');
const voiceEnvironment=document.querySelector('#voiceEnvironment');
let voiceRecognition=null;
let voiceListening=false;
let voiceSaveStatusTimer=null;


function updateVoiceEnvironment(){
 const localHost=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 const secure=window.isSecureContext||localHost;
 const isPhone=/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
 if(!voiceEnvironment)return;
 voiceEnvironment.className='voice-environment '+(secure?'ready':'notice');
 if(secure){
  voiceEnvironment.innerHTML=`<b>マイク確認の準備OK</b><span>${isPhone?'スマホ':'この端末'}のChromeで、下のボタンを押してください。</span>`;
 }else{
  voiceEnvironment.innerHTML='<b>スマホ表示は成功しています</b><span>現在は家庭内HTTP接続です。Chromeの安全制限により、機種によってマイクが利用できない場合があります。まず「マイク診断」を実行してください。</span>';
 }
}

function voiceReportKey(){return 'stepup-voice-report-'+current}
function updateVoicePersonalization(){
 const recommended=current==='sakuya';
 const badge=voiceCoach.querySelector('.voice-badge');
 if(badge)badge.textContent=recommended?'朔埜おすすめ':'音声でも記録OK';
 const guide=document.querySelector('#voiceGuide');
 if(guide)guide.textContent=recommended
  ?'「今日は何をしたか」「難しかったこと」「明日やりたいこと」を自由に話してね。'
  :'今日できたことや難しかったことを、短く話してください。';
 const saved=JSON.parse(localStorage.getItem(voiceReportKey())||'null');
 voiceTranscript.value=saved?.transcript||'';
 if(saved?.response){showVoiceResult(saved.response,saved.stepUp,saved.nextAction)}else{voiceResult.classList.add('hidden');voiceResult.innerHTML=''}
}
function renderReport(){
 if(!reportScreen)return;
 const saved=JSON.parse(localStorage.getItem(key())||'{}'),tasks=activeTasks(),checks=saved.checks||{};
 const person=document.querySelector('#reportPerson'),list=document.querySelector('#reportChecklist'),input=document.querySelector('#reportTranscript'),result=document.querySelector('#reportResult'),tomorrow=document.querySelector('#reportTomorrow');
 if(person)person.textContent=data[current].name+' / 今日の学習報告';
 if(list)list.innerHTML=tasks.map((task,index)=>`<label class="report-check ${checks[index]?'done':''}"><input type="checkbox" data-report-index="${index}" ${checks[index]?'checked':''}><span><strong>${escapeHtml(task[1])}</strong><small>${escapeHtml(task[0])}・${escapeHtml(task[2])}</small></span><b>${checks[index]?'完了':'未完了'}</b></label>`).join('');
 list?.querySelectorAll('[data-report-index]').forEach(box=>box.onchange=()=>{
  const latest=JSON.parse(localStorage.getItem(key())||'{}');latest.checks=latest.checks||{};latest.checks[box.dataset.reportIndex]=box.checked;localStorage.setItem(key(),JSON.stringify(latest));renderReport();render();
 });
 const report=JSON.parse(localStorage.getItem(voiceReportKey())||'null');
 if(input)input.value=report?.transcript||'';
 if(result){if(report?.response){const summary=report.summary||{};const progressRows=(summary.materialChanges||[]).map(change=>`<p>✓ ${escapeHtml(change.name)} P${change.before} → P${change.after}</p>`).join('');result.innerHTML=`<small>STEP UP AI</small><h3>${escapeHtml(report.response)}</h3><div><b>保存しました！</b><p>更新内容</p><p>✓ チェック項目${summary.checkedCount?` (${summary.checkedCount}件)`:''}</p><p>✓ 自由記述</p><p>✓ 教材進捗</p>${progressRows}<p>✓ 課題・提出期限</p><p>✓ 今日のStep Up</p><p>✓ 明日の学習計画</p></div><div><b>今日のStep Up</b><p>${escapeHtml(report.stepUp||'')}</p></div><div><b>明日の一歩</b><p>${escapeHtml(report.nextAction||'')}</p></div>`;result.classList.remove('hidden')}else{result.classList.add('hidden');result.innerHTML=''}}
 const plan=JSON.parse(localStorage.getItem(nextPlanKey(current))||'null');
 if(tomorrow)tomorrow.innerHTML=plan?.items?.length?`<strong>${plan.items.length}件の候補を準備しました。</strong><span>${plan.items.slice(0,3).map(item=>escapeHtml(item.title)).join(' / ')}${plan.items.length>3?' ほか':''}</span>`:'未完了の課題はありません。休息を優先する計画を準備します。';
}
function showVoiceResult(response,stepUp,nextAction){
 voiceResult.innerHTML=`<small>STEP UP AI</small><h3>${response}</h3><div><b>今日のStep Up</b><p>${stepUp}</p></div><div><b>明日の一歩</b><p>${nextAction}</p></div>`;
 voiceResult.classList.remove('hidden');
}
function analyzeVoiceReport(text){
 const t=text.trim();
 const positive=/(終わ|でき|進め|頑張|やった|集中|挑戦|質問|分か)/.test(t);
 const difficult=/(難し|分から|できな|疲れ|無理|つかれ)/.test(t);
 const math=/(数学|算数)/.test(t), english=/(英語|単語)/.test(t), reading=/(読書|感想文|国語)/.test(t);
 let subject=math?'数学':english?'英語':reading?'国語':'今日の学習';
 let response=positive?`${subject}に取り組んだことを、きちんと報告できたね。`:`今日の様子を言葉にできたことが、まず大切な一歩です。`;
 if(difficult)response+=` 難しかったことにも気づけています。今日は責めずに、次の一歩を小さくしよう。`;
 let stepUp=positive?`${subject}を途中で投げ出さず、自分の言葉で振り返れた。`:`自分の状態をAIコーチに伝えられた。`;
 let nextAction=difficult?`${subject}を明日は10分だけ復習し、分からない所を一つ質問する。`:`明日は最初のミッションを一つ終えてから、次へ進む。`;
 return {response,stepUp,nextAction};
}
function applyAssignmentReport(id,currentText){
 // Sprint 18/21: 課題進捗は「当日の計画」のチェック(reflectTaskCheckToAssignment)でのみ更新する。
 // ここでは課題データを一切変更せず、AIコーチ用のコメント生成に使う情報だけを組み立てて返す。
 // completedItemsは、今回チェックされているassignmentId(collectTodayCheckedAssignmentIds)を基準にし、
 // canonical・customItemsの区別なくProgressEngine.getAll()から正式な表示名(title)を取得する。
 // これにより、チェックしていない別の課題が誤って混ざることを防ぐ。
 const saved=JSON.parse(localStorage.getItem(key())||'{}');
 const tasks=activeTasks(),checks=saved.checks||{};
 const allItems=ProgressEngine.getAll(id);
 const checkedIds=collectTodayCheckedAssignmentIds();
 const completedItems=[...checkedIds].map(cid=>allItems.find(it=>it.id===cid)).filter(Boolean);
 return {items:allItems,completedItems,checks:{...checks},tasks,matchedByCheck:completedItems.length,matchedByText:0,unmatchedFreeText:false};
}
function applyMaterialReport(id,report,text){
 const materials=getMaterialsFor(id),normalized=normalizeAssignmentText(text);
 report.tasks.forEach((task,index)=>{
  if(!report.checks[index])return;
  const title=normalizeAssignmentText(task[1]);
  const material=materials.find(item=>title.includes(normalizeAssignmentText(item.name))||normalizeAssignmentText(item.name).includes(title));
  if(material){
   const total=Number(material.total||100),target=Number(material.todayTo||0);
  material.current=total;
   material.done=material.current>=total;
  syncLearningProgress(id,material.name,material.current,total);
  }
 });
 materials.forEach(material=>{
  const title=normalizeAssignmentText(material.name);
  const reportedPage=extractReportedPage(text,material.name);
  if(title&&normalized.includes(title)&&/(完了|終わ|進め|やった|できた|ページ|p\d+)/i.test(text)){
  const total=Number(material.total||100);
  material.current=reportedPage===null?total:Math.min(total,Math.max(Number(material.current||0),reportedPage));
   material.done=material.current>=Number(material.total||100);
  syncLearningProgress(id,material.name,material.current,total);
  }
 });
 saveMaterials(materials);
 return materials;
}
function saveAssignmentReport(id,text,report){
 const reportKey=`stepup-assignment-report-${id}`;
 localStorage.setItem(reportKey,JSON.stringify({
  childName:assignmentData[id]?.childName,
  transcript:text,
    additionalProgress:text,
  completedTaskIndices:Object.keys(report.checks).filter(index=>report.checks[index]),
  completedAssignments:report.completedItems.map(item=>item.id),
  savedAt:new Date().toISOString()
 }));
}
function saveVoiceReport(){
 clearTimeout(window.voiceSaveStatusTimer);
 voiceStatus.textContent='';
 const text=voiceTranscript.value.trim();
 const reportState=JSON.parse(localStorage.getItem(key())||'{}'),reportChecks=reportState.checks||{};
 const checkedCount=Object.values(reportChecks).filter(Boolean).length;
 if(!text&&!checkedCount){voiceStatus.textContent='完了した項目にチェックするか、今日の記録を入力してください。';voiceTranscript.focus();return}
 try{
 const beforeMaterials=getMaterials().map(item=>({name:item.name,current:Number(item.current||0)}));
 const beforeAssignments=getAssignments().map(item=>({name:item.name,current:Number(item.current||0)}));
 const commitMessages=commitTodayCheckedAssignments();
 const result=analyzeVoiceReport(text);
 const assignmentReport=applyAssignmentReport(current,text);
 const materialReport=applyMaterialReport(current,assignmentReport,text);
 const stepUp=assignmentStepText(current,text);
 const tomorrowPlan=saveTomorrowPlan(current);
 const materialChanges=materialReport.map(item=>{const before=beforeMaterials.find(entry=>normalizeAssignmentText(entry.name)===normalizeAssignmentText(item.name));const after=Number(item.current||0);return before&&before.current!==after?{name:item.subject?`${item.subject} ${item.name}`:item.name,before:before.current,after}:null}).filter(Boolean);
 const assignmentChanges=getAssignments().filter(item=>{const before=beforeAssignments.find(entry=>normalizeAssignmentText(entry.name)===normalizeAssignmentText(item.name));return before&&before.current!==Number(item.current||0)});
 const summary={checkedCount,materialChanges,assignmentChanged:assignmentChanges.length>0};
 saveAssignmentReport(current,text,assignmentReport);
 localStorage.setItem(voiceReportKey(),JSON.stringify({transcript:text,additionalProgress:text,...result,stepUp,completedAssignments:assignmentReport.completedItems.map(item=>item.id),updatedMaterials:materialReport.filter(item=>item.done).map(item=>item.name),tomorrowPlan:tomorrowPlan.map(item=>item.assignmentId),summary,savedAt:new Date().toISOString()}));
 const saved=JSON.parse(localStorage.getItem(key())||'{}');
 saved.step=stepUp;
 localStorage.setItem(key(),JSON.stringify(saved));
 {
  const stepSaved=JSON.parse(localStorage.getItem(key())||'{}');
  stepSaved.step=stepUp;
  localStorage.setItem(key(),JSON.stringify(stepSaved));
 }
 stepMessage.textContent=stepUp;
 showVoiceResult(result.response,stepUp,result.nextAction);
renderReport();
render();
if(document.querySelector('#family')?.classList.contains('active'))renderFamily();

const refreshedVoiceStatus=document.querySelector('#voiceStatus');
if(refreshedVoiceStatus){
refreshedVoiceStatus.textContent='保存完了しました';
voiceSaveStatusTimer=setTimeout(()=>{
const currentVoiceStatus=document.querySelector('#voiceStatus');
if(currentVoiceStatus?.textContent==='保存完了しました'){
currentVoiceStatus.textContent='';
}
},2500);
}

const refreshedReportStatus=document.querySelector('#reportStatus');
if(refreshedReportStatus){
refreshedReportStatus.textContent=`報告を保存しました。${commitMessages.join(' ')}`;
}
 }catch(error){
  voiceStatus.textContent='保存に失敗しました';
  console.error('音声報告の保存に失敗しました',error);
 }
}
function setVoiceStatus(message,state=''){
 voiceStatus.textContent=message;
 voiceStart.dataset.state=state;
}
function voiceLog(label,detail,ok=true){
 const time=new Date().toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const row=document.createElement('article');row.className=ok?'ok':'ng';
 row.innerHTML=`<b>${ok?'OK':'確認'}</b><span><strong>${label}</strong><small>${time}　${detail}</small></span>`;
 micDiagnosticResult.prepend(row);
}
function speechErrorMessage(code){
 const messages={
  'not-allowed':'マイクが許可されていません。Chromeのアドレスバー左側から「マイク：許可」にしてください。',
  'service-not-allowed':'音声認識サービスが利用できません。Chromeでインターネット接続を確認してください。',
  'no-speech':'声を確認できませんでした。マイクに近づき、少し大きめの声で話してください。',
  'audio-capture':'マイクを取得できません。スマホまたはPCのマイク設定を確認してください。',
  'network':'文字起こしサービスとの通信に失敗しました。インターネット接続を確認してください。',
  'aborted':'音声入力を停止しました。'
 };
 return messages[code]||`音声認識エラー：${code||'不明'}`;
}
function setupSpeechRecognition(){
 const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SpeechRecognition){voiceStart.classList.add('unsupported');setVoiceStatus('このブラウザは音声入力非対応・手入力できます','error');return}
 voiceRecognition=new SpeechRecognition();
 voiceRecognition.lang='ja-JP';voiceRecognition.interimResults=true;voiceRecognition.continuous=false;voiceRecognition.maxAlternatives=1;
 voiceRecognition.onstart=()=>{voiceListening=true;voiceStart.classList.add('listening');setVoiceStatus('聞いています…「テストです」と話してください','listening');voiceLog('音声認識開始','SpeechRecognition.start() が正常に開始しました。')};
 voiceRecognition.onaudiostart=()=>{setVoiceStatus('マイクが声を待っています…','audio');voiceLog('マイク取得','ブラウザが音声入力を開始しました。')};
 voiceRecognition.onsoundstart=()=>{setVoiceStatus('声を検出しました。文字に変換中…','sound');voiceLog('音声検出','声または周囲の音を検出しました。')};
 voiceRecognition.onspeechstart=()=>{setVoiceStatus('話し声を検出しました。続けてください','speech');voiceLog('話し声検出','日本語の音声として処理しています。')};
 voiceRecognition.onresult=e=>{
  let finalText='',interim='';
  for(let i=e.resultIndex;i<e.results.length;i++){
   const part=e.results[i][0].transcript;
   if(e.results[i].isFinal)finalText+=part;else interim+=part;
  }
  voiceTranscript.value=(voiceTranscript.dataset.base||'')+finalText+interim;
  setVoiceStatus(finalText?'文字起こしできました。内容を確認してください':'文字に変換中…','result');
  if(finalText)voiceLog('文字起こし成功',`「${finalText.slice(0,30)}${finalText.length>30?'…':''}」`);
 };
 voiceRecognition.onspeechend=()=>{setVoiceStatus('話し終わりを検出しました。結果を待っています…','processing')};
 voiceRecognition.onend=()=>{
  voiceListening=false;voiceStart.classList.remove('listening');voiceTranscript.dataset.base=voiceTranscript.value;
  if(voiceTranscript.value.trim())setVoiceStatus('聞き取り完了・内容を確認してください','done');
  else if(voiceStart.dataset.state!=='error')setVoiceStatus('文字になりませんでした。下の診断履歴を確認してください','empty');
 };
 voiceRecognition.onerror=e=>{
  voiceListening=false;voiceStart.classList.remove('listening');
  const msg=speechErrorMessage(e.error);setVoiceStatus(msg,'error');voiceLog('音声認識エラー',`${e.error||'unknown'}：${msg}`,false);
 };
}

// Sprint 10: real microphone level + speech-result diagnostics
function diagnosticRow(ok,label,detail){
 return `<article class="${ok?'ok':'ng'}"><b>${ok?'OK':'確認'}</b><span><strong>${label}</strong><small>${detail}</small></span></article>`;
}
async function measureMicrophone(stream){
 const AudioContext=window.AudioContext||window.webkitAudioContext;
 if(!AudioContext)return {ok:true,detail:'マイク接続は確認済み（音量測定は未対応）'};
 const ctx=new AudioContext(),source=ctx.createMediaStreamSource(stream),analyser=ctx.createAnalyser();
 analyser.fftSize=512;source.connect(analyser);const data=new Uint8Array(analyser.fftSize);
 let peak=0;const started=performance.now();
 while(performance.now()-started<1800){
  analyser.getByteTimeDomainData(data);let sum=0;
  for(const v of data){const n=(v-128)/128;sum+=n*n}
  peak=Math.max(peak,Math.sqrt(sum/data.length));
  await new Promise(r=>setTimeout(r,80));
 }
 await ctx.close();
 return peak>0.012?{ok:true,detail:`声・周囲音を検出しました（入力レベル ${Math.round(peak*100)}）`}:{ok:false,detail:'音量がほぼ0です。端末のマイク許可と入力デバイスを確認してください。'};
}
async function runMicrophoneDiagnostic(){
 micTestBtn.disabled=true;micTestBtn.textContent='声を出して診断中…';
 micDiagnosticResult.innerHTML='<p>約2秒、マイクに向かって「テストです」と話してください。</p>';
 const protocol=location.protocol,localHost=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 const secure=window.isSecureContext||localHost,recognition=!!(window.SpeechRecognition||window.webkitSpeechRecognition);
 const media=!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
 let permission='未確認',permissionOK=false,level={ok:false,detail:'未測定'},stream=null;
 try{
  if(!media)throw new Error('media-unsupported');
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  permission='マイクへの接続に成功しました';permissionOK=true;level=await measureMicrophone(stream);
 }catch(error){
  if(error.name==='NotAllowedError'||error.name==='PermissionDeniedError')permission='ブラウザまたはWindowsでマイクが拒否されています';
  else if(error.name==='NotFoundError'||error.name==='DevicesNotFoundError')permission='使用できるマイクが見つかりません';
  else if(error.name==='NotReadableError'||error.name==='TrackStartError')permission='別のアプリがマイクを使用中の可能性があります';
  else if(error.message==='media-unsupported')permission=secure?'このブラウザではマイク接続機能を利用できません':'家庭内HTTP接続ではChromeがマイク機能を停止する場合があります';
  else permission=`マイク接続に失敗しました（${error.name||'unknown'}）`;
 }finally{if(stream)stream.getTracks().forEach(track=>track.stop())}
 const protocolDetail=protocol==='file:'?'index.htmlを直接開いています。start.batから開いてください。':secure?`${location.origin} で安全に開いています。`:'音声にはHTTPSまたはlocalhostが必要です。';
 micDiagnosticResult.innerHTML=[
  diagnosticRow(secure,'接続方法',protocolDetail),
  diagnosticRow(media,'マイク機能',media?'ブラウザがマイク接続に対応しています。':'Chromeで開いてください。'),
  diagnosticRow(permissionOK,'マイク許可',permission),
  diagnosticRow(level.ok,'実際の音声入力',level.detail),
  diagnosticRow(recognition,'日本語文字起こし機能',recognition?'Chromeの音声認識機能を確認しました。':'音声認識機能が見つかりません。')
 ].join('')+(permissionOK&&level.ok&&recognition?'<p class="diagnostic-success">マイク入力は正常です。次に「タップして話す」を押し、「テストです」と話してください。</p>':'<p class="diagnostic-help">「接続方法」が確認になる場合は家庭内HTTPの制限です。「マイク許可」が確認になる場合はChromeのサイト設定を確認してください。手入力での報告はそのまま利用できます。</p>');
 micTestBtn.disabled=false;micTestBtn.textContent='もう一度診断';
}
micTestBtn.onclick=runMicrophoneDiagnostic;

function openReport(){renderReport();show(reportScreen)}
if(quickVoice)quickVoice.onclick=openReport;
document.querySelector('#reportBack').onclick=()=>show(mission);
document.querySelector('#reportOpenVoice').onclick=()=>{show(mission);voiceCoach.scrollIntoView({behavior:'smooth',block:'start'});setTimeout(()=>voiceStart.focus(),350)};
document.querySelector('#reportSubmit').onclick=()=>{voiceTranscript.value=document.querySelector('#reportTranscript').value.trim();saveVoiceReport()};
voiceStart.onclick=async()=>{
 if(!voiceRecognition){setVoiceStatus('音声入力に対応していないため、下の欄へ手入力してください','error');voiceTranscript.focus();return}
 if(voiceListening){voiceRecognition.stop();return}
 const localHost=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 const secure=window.isSecureContext||localHost;
 try{
  // 安全な接続ではマイク取得を先に確認。不安全な家庭内HTTPでは、
  // SpeechRecognitionを直接試し、端末側の実際の挙動を診断する。
  if(secure&&navigator.mediaDevices?.getUserMedia){
   const preflight=await navigator.mediaDevices.getUserMedia({audio:true});preflight.getTracks().forEach(t=>t.stop());
  }
  voiceTranscript.dataset.base=voiceTranscript.value.trim()?voiceTranscript.value.trim()+' ':'';
  setVoiceStatus(secure?'音声認識を開始しています…':'家庭内HTTPで音声認識を試しています…','starting');
  voiceRecognition.start();
 }catch(e){
  const msg=e.name==='NotAllowedError'?'マイクが許可されていません。Chromeのサイト設定から許可してください。':e.name==='SecurityError'?'この接続ではChromeがマイクを許可しません。スマホ表示と手入力は利用できます。':`マイクを開始できません（${e.name||'unknown'}）`;
  setVoiceStatus(msg,'error');voiceLog('開始前チェック',msg,false);
 }
};
voiceAnalyze.onclick=saveVoiceReport;
voiceClear.onclick=()=>{voiceTranscript.value='';voiceTranscript.dataset.base='';voiceResult.classList.add('hidden');voiceResult.innerHTML='';setVoiceStatus('マイク待機中');micDiagnosticResult.innerHTML='<p>まだ診断していません。</p>';localStorage.removeItem(voiceReportKey())};
setupSpeechRecognition();
updateVoiceEnvironment();

// Refresh voice content whenever a player page is rendered.
const sprint8Render=render;
render=function(){sprint8Render();updateVoicePersonalization();if(reportScreen?.classList.contains('active'))renderReport()};
// Sprint 11: 講師コメント → 学習計画・課題・AIコメントへの反映
(function(){
 const teacherSection=document.querySelector('#teacherCommentSection');
 if(!teacherSection)return; // UIが無い場合は他画面に影響を与えず終了
 const teacherInput=document.querySelector('#teacherCommentInput');
 const teacherCreateBtn=document.querySelector('#teacherCommentCreateDraft');
 const teacherClearBtn=document.querySelector('#teacherCommentClear');
 const teacherDraftBox=document.querySelector('#teacherCommentDraft');
 const teacherPlanDraft=document.querySelector('#teacherPlanDraft');
 const teacherAssignmentDraft=document.querySelector('#teacherAssignmentDraft');
 const teacherAiCommentDraft=document.querySelector('#teacherAiCommentDraft');
 const teacherApplyBtn=document.querySelector('#teacherCommentApply');
 const teacherStatus=document.querySelector('#teacherCommentStatus');

 function teacherApi(){return window.StepUpTeacherComments}

 function renderTeacherCommentSection(){
  if(!teacherApi()){teacherSection.classList.add('hidden');return}
  teacherSection.classList.remove('hidden');
  const childId=current;
  if(teacherInput)teacherInput.value=teacherApi().getComment(childId)||'';
  const draft=teacherApi().getDraft(childId);
  if(draft){
   teacherDraftBox?.classList.remove('hidden');
   if(teacherPlanDraft)teacherPlanDraft.value=draft.plan||'';
   if(teacherAssignmentDraft)teacherAssignmentDraft.value=draft.assignment||'';
   if(teacherAiCommentDraft)teacherAiCommentDraft.value=draft.aiComment||'';
  }else{
   teacherDraftBox?.classList.add('hidden');
   if(teacherPlanDraft)teacherPlanDraft.value='';
   if(teacherAssignmentDraft)teacherAssignmentDraft.value='';
   if(teacherAiCommentDraft)teacherAiCommentDraft.value='';
  }
  if(teacherStatus)teacherStatus.textContent='';
 }

 teacherInput?.addEventListener('input',()=>{
  if(!teacherApi())return;
  teacherApi().saveComment(current,teacherInput.value);
 });

 teacherCreateBtn?.addEventListener('click',()=>{
  if(!teacherApi())return;
  const text=(teacherInput?.value||'').trim();
  if(!text){if(teacherStatus)teacherStatus.textContent='講師コメントを入力してください';return}
  try{
   teacherApi().saveComment(current,teacherInput.value);
   teacherApi().createDraft(current,text);
   renderTeacherCommentSection();
   if(teacherStatus)teacherStatus.textContent='反映案を作成しました。内容を確認してください。';
  }catch(e){console.error('講師コメントの解析に失敗しました',e);if(teacherStatus)teacherStatus.textContent='反映案の作成に失敗しました。';}
 });

 teacherClearBtn?.addEventListener('click',()=>{
  if(!teacherApi())return;
  if(!confirm('講師コメントの入力と未反映の候補を消しますか？（反映済みの内容は消えません）'))return;
  teacherApi().clear(current);
  if(teacherInput)teacherInput.value='';
  renderTeacherCommentSection();
  if(teacherStatus)teacherStatus.textContent='入力を消しました。';
 });

 teacherApplyBtn?.addEventListener('click',()=>{
  if(!teacherApi())return;
  const childId=current;
  const editedDraft={
   sourceText:teacherInput?.value||'',
   plan:teacherPlanDraft?.value||'',
   assignment:teacherAssignmentDraft?.value||'',
   aiComment:teacherAiCommentDraft?.value||''
  };
  const ctx={
   getAssignments:()=>{try{return getAssignments()}catch{return []}},
   saveAssignments:(list)=>{try{saveAssignments(list)}catch(e){console.error(e)}},
   readPlan:()=>{try{return JSON.parse(localStorage.getItem(key())||'{}')}catch{return {}}},
   writePlan:(planData)=>{try{localStorage.setItem(key(),JSON.stringify(planData))}catch(e){console.error(e)}},
   getBaseTasks:()=>{try{return activeTasks()}catch{return []}}
  };
  try{
   teacherApi().applyDraft(childId,editedDraft,ctx);
   if(teacherInput)teacherInput.value='';
   renderTeacherCommentSection();
   if(teacherStatus)teacherStatus.textContent='まとめて反映しました。';
   try{render()}catch(e){console.error(e)}
   try{if(document.querySelector('#assignments')?.classList.contains('active'))renderAssignments()}catch(e){console.error(e)}
   try{if(document.querySelector('#family')?.classList.contains('active'))renderFamily()}catch(e){console.error(e)}
  }catch(e){
   console.error('講師コメントの反映に失敗しました',e);
   if(teacherStatus)teacherStatus.textContent='反映に失敗しました。もう一度お試しください。';
  }
 });

 const preSprint11RenderReport=renderReport;
 renderReport=function(){
  preSprint11RenderReport();
  try{renderTeacherCommentSection()}catch(e){console.error('講師コメント欄の表示に失敗しました',e)}
 };


})();
