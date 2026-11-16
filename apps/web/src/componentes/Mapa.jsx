import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { dinheiro } from '../formatos.js';

const PALMAS = [-10.184, -48.334];
// marcador em círculo: dispensa as imagens padrão do Leaflet, que o Vite não resolve sozinho
const marcador = (lat, lng, radius = 9) => L.circleMarker([lat, lng], { radius, color: '#006642', fillColor: '#008254', fillOpacity: 0.9, weight: 2 });

/** EAP 1.3.3: mapa interativo (Leaflet + OpenStreetMap) dos espaços com coordenadas. `raio` e `rotulo` opcionais por espaço. */
export function Mapa({ espacos }) {
  const div = useRef(null);
  const mapa = useRef(null);

  useEffect(() => {
    mapa.current = L.map(div.current).setView(PALMAS, 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(mapa.current);
    return () => mapa.current.remove();
  }, []);

  useEffect(() => {
    const grupo = L.featureGroup();
    for (const e of espacos.filter((x) => x.latitude != null)) {
      const a = document.createElement('a');
      a.href = `/espacos/${e.id}`;
      a.textContent = e.rotulo ?? `${e.nome} · a partir de ${dinheiro(e.preco_a_partir_centavos)}`;
      const m = marcador(Number(e.latitude), Number(e.longitude), e.raio).addTo(grupo);
      if (e.id) m.bindPopup(a);
    }
    grupo.addTo(mapa.current);
    if (grupo.getLayers().length) mapa.current.fitBounds(grupo.getBounds(), { maxZoom: 14, padding: [24, 24] });
    return () => grupo.remove();
  }, [espacos]);

  return <div ref={div} className="mapa" role="region" aria-label="Mapa dos espaços" />;
}

/** Um ponto só, na página do espaço. */
export function MapaPonto({ lat, lng }) {
  return <Mapa espacos={[{ id: '', nome: 'Local', latitude: lat, longitude: lng }]} />;
}
