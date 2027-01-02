/* QAFAR legacy vehicle materials. No mesh/UV/texture rewriting, no added draws.
   Exact audited material IDs for atlas models; set scalar PBR parameters once
   at model load (before personalization). Mobile packed Lambert world remains
   light-weight. Preview uses existing studio environment map. */
(function(g){
'use strict';
const version='legacy-pbr-1';
const profile={
 paint:{rough:.28,metal:.27,env:1.10},atlasPaint:{rough:.43,metal:.045,env:.65},
 rubber:{rough:.82,metal:0,env:.14},wheelAtlas:{rough:.61,metal:.10,env:.34},
 glass:{rough:.12,metal:0,env:.78},lamp:{rough:.19,metal:.06,env:.80},
 plastic:{rough:.66,metal:.02,env:.27},leather:{rough:.59,metal:0,env:.22},
 metal:{rough:.28,metal:.82,env:1.13},mirror:{rough:.12,metal:.88,env:1.15},
 mixed:{rough:.53,metal:.075,env:.40},screen:{rough:.29,metal:.08,env:.48},
 plate:{rough:.48,metal:.03,env:.38},trimGloss:{rough:.30,metal:.06,env:.63}
};
const exact={
 'qafar-truck':{'qafar orange paint':'paint','window glass':'glass','chrome':'metal','brushed aluminum':'metal','brake steel':'metal','mirror glass':'mirror','tire rubber':'rubber','seat leather':'leather','dashboard':'plastic','headliner':'leather','black plastic':'plastic','charcoal trim':'plastic','headlight lens':'lamp','taillight':'lamp','center screen':'screen','bed liner':'rubber'},
 gmc:{fontbody_17:'atlasPaint',boot_1:'atlasPaint',glass:'glass',wheel_2:'wheelAtlas',wheel_3:'wheelAtlas',bumpback_1:'mixed',bumpback_2:'mixed',bumpback_0:'metal',gmcmarke_2:'metal',gmcmarke_1:'mixed',transmissi_1:'metal',door_lf_ok_7:'plastic'},
 nissan:{ddsen:'atlasPaint',cabin:'mixed',lower_part:'mixed',wheel:'wheelAtlas'},
 corolla:{body:'paint',door:'paint',chrome:'metal',chrome_bump:'metal',silver:'metal',glass:'glass',d_glass:'glass',r_glass:'glass',lamp_glass_bump:'lamp',black_m:'plastic',black:'plastic',material:'mixed',stwheel:'leather',dash:'plastic',orange:'lamp',plate:'plate'},
 hilux:{'01_-_default':'glass',material_126:'atlasPaint','09_-_default':'mixed','07_-_default02':'metal',material_129:'plastic',material_128:'wheelAtlas'},
 caprice:{carpaint:'paint',black_plastic:'plastic',love_you_blkplastic_textured_007__ffffffff:'plastic',blackreflect:'trimGloss',clearglass:'glass',windowglass:'glass',lens:'lamp',mirror:'mirror',orangeglass:'lamp',redglasslight:'lamp',redglassss:'lamp',redled:'lamp',black:'plastic',black__spec:'trimGloss',chrome:'metal',gold:'metal'},
 porsche:{paint:'paint',coat:'trimGloss',window:'glass',glass:'glass',plastic:'plastic',full_black:'plastic',silver:'metal',rubber:'rubber',lights:'lamp',tex_shiny:'mixed',logo:'mixed',license:'plate'},
 blazer:{carpaint:'paint',carpaint_2:'paint',windows:'glass',lightg_glass:'lamp',tire:'rubber',details:'mixed',det_2:'mixed',badges:'mixed'},
 corvette:{body_color:'paint',black:'plastic',plastic:'plastic',painted_black:'trimGloss',chrome:'metal',mirror:'mirror',windshield:'glass',other_glasses_than_windshield:'glass',dark_engine_view_glass:'glass',tire_treads:'rubber',tire_sidewall:'rubber',headlights:'lamp',taillights:'lamp',day_lights:'lamp',interior_aluminium:'metal',aluminium:'metal',brake_disc:'metal',interior_display:'screen'},
 kodiak:{chevrolet_kodiak_c70_glass_mat:'glass',chevrolet_kodiak_c70_cab_mat:'atlasPaint',chevrolet_kodiak_c70_mat:'atlasPaint',chevrolet_kodiak_c70_gauges_mat:'mixed',chevrolet_kodiak_c70_gauges_glass_mat:'glass',shaft_mat:'metal',ford_clt9000_wheel_mat:'wheelAtlas',gmc9500_wheels_mat:'wheelAtlas'}
};
const oldIds=['qafar-truck','gmc','nissan','corolla','police-corolla','hilux','gulf-hilux-vigo','blazer','corvette','porsche','kodiak','caprice','gulf-pickup','gulf-suv','trail-bike'];
function classify(id,m){
 const n=String(m?.name||'').toLowerCase();if(!n)return '';
 if(id==='police-corolla')id='corolla';const e=exact[id]?.[n];if(e)return e;
 // Generic only on semantically named Gulf meshes, not arbitrary numbered atlas materials.
 if(id.startsWith('gulf-')){
  if(/^paint(?:_body)?(?:\.\d+)?$/.test(n))return 'paint';
  if(/^tire(?:_|$)/.test(n))return 'rubber';
  if(/^(?:rim_(?:machined|paint)|chrome|brake_disc|rim_nut|reflector)/.test(n))return 'metal';
  if(/^(?:mirror_glass)$/.test(n))return 'mirror';
  if(/^(?:glass)$/.test(n))return 'glass';
  if(/^(?:light_(?:front|rear)|lamp_red)/.test(n))return 'lamp';
  if(/^(?:trim_matte|trim_dark|panel_gap|bedliner|chassis|interior)/.test(n))return 'plastic';
  if(/^trim_gloss/.test(n))return 'trimGloss';
  if(/^leather/.test(n))return 'leather';if(/^screen/.test(n))return 'screen';
 }
 if(id==='corvette'){
  if(/^(?:interior_(?:trim|buttons)|grille_\d+|grill_4_speakers|carpet)$/.test(n))return 'plastic';
  if(/^seats_/.test(n))return 'leather';if(/(?:indicator|brake_lights|reverse_lights|license_plate_lights)/.test(n))return 'lamp';
 }
 return '';
}
function apply(root,id,{studio=false,mobile=false}={}){
 const report={id,studio,mobile,changed:0,skipped:0,roles:{}};
 if(!root||!oldIds.includes(id))return report;
 // Preserve actual original custom color, shader, texture data and transparency.
 // On packed mobile world models we deliberately retain the light Lambert material.
 const seen=new Set();
 root.traverse(o=>{if(!o.isMesh||!o.material)return;for(const m of [].concat(o.material)){
  if(!m||seen.has(m))continue;seen.add(m);let role=id==='trail-bike'?(m.isMeshPhysicalMaterial?'paint':m.roughness>.75?'rubber':m.metalness>.4?'metal':''):classify(id,m);if(!role){report.skipped++;continue}
  if(!m.isMeshStandardMaterial){report.skipped++;continue}
  const p=profile[role],stamp=version+'|'+id+'|'+studio+'|'+mobile;
  if(m.userData?.qafarLegacySurface===stamp)continue;
  m.userData={...(m.userData||{}),qafarLegacySurface:stamp};
  const metal=studio?p.metal:Math.min(p.metal,role==='metal'||role==='mirror'?.49:.34);
  m.roughness=studio?p.rough:Math.min(.90,p.rough+.045);
  m.metalness=metal;
  m.envMapIntensity=studio?p.env:Math.min(.75,p.env);
  // Atlas rough/metal textures remain alive; do not enable extra render passes.
  if(m.isMeshPhysicalMaterial&&role==='paint'&&studio&&'clearcoat' in m){m.clearcoat=Math.max(m.clearcoat||0,.45);m.clearcoatRoughness=.27}
  report.changed++;report.roles[role]=(report.roles[role]||0)+1;
 }});
 return report;
}
g.FrontierVehicleMaterials={version,oldIds,classify,apply,profile};
})(typeof window!=='undefined'?window:globalThis);
