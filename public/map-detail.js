'use strict';
let showBuildings3D=false;
const earlierWorldPage=renderWorld;
renderWorld=function(){let html=earlierWorldPage();return html.replace('<div class="map-north">',`<button class="map-3d-toggle" data-action="building3D" aria-pressed="${showBuildings3D}">${showBuildings3D?'2D 平面':'3D 建筑'}</button><div class="map-north">`).replace('插画</button>','示意图</button>');};
function decorateRealMap(map){
  const layers=map.getStyle().layers||[],buildings=layers.find(l=>l['source-layer']==='building'&&l.source);
  if(buildings&&!map.getLayer('parallel-building-volume')){
    const label=layers.find(l=>l.type==='symbol'&&l.layout?.['text-field']);
    map.addLayer({id:'parallel-building-volume',type:'fill-extrusion',source:buildings.source,'source-layer':'building',minzoom:15,
      layout:{visibility:showBuildings3D?'visible':'none'},paint:{'fill-extrusion-color':'#c7b79c','fill-extrusion-opacity':.82,
      'fill-extrusion-height':['case',['has','render_height'],['to-number',['get','render_height'],6],['has','height'],['to-number',['get','height'],6],6],
      'fill-extrusion-base':['case',['has','render_min_height'],['to-number',['get','render_min_height'],0],0]}},label?.id);
  }
  if(map.getLayer('parallel-building-volume'))map.setLayoutProperty('parallel-building-volume','visibility',showBuildings3D?'visible':'none');
  map.setPitch(showBuildings3D?45:0);positionMapMarkers();
  const button=$('.map-3d-toggle');if(button){button.textContent=showBuildings3D?'2D 平面':'3D 建筑';button.setAttribute('aria-pressed',String(showBuildings3D));}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action="building3D"],[data-action="retryStreet"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();
  if(b.dataset.action==='retryStreet'){mapMode='street';renderMap();return;}
  if(!vectorMap||mapMode!=='street'||!streetReady){toast('请先连接真实街道地图，再切换建筑视角。');return;}
  showBuildings3D=!showBuildings3D;decorateRealMap(vectorMap);if(showBuildings3D)toast('建筑轮廓来自地图数据；缺少高度的建筑按 6 米示意。');
},true);
mapMode='street';mapZoom=16.6;render(currentView);
