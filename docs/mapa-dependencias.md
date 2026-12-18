# Dependências de Mapa

Para o mapa interativo no registo de farmácias, foram instaladas as seguintes dependências:

## Versões exatas

- `leaflet@1.9.4`
- `react-leaflet@4.2.1`
- `@types/leaflet@1.9.8`

## Comando de instalação

```bash
cd frontend
npm install leaflet@1.9.4 react-leaflet@4.2.1 @types/leaflet@1.9.8
```

## Uso

- Importar CSS: `import 'leaflet/dist/leaflet.css'` em `main.tsx`
- Componente: `MapContainer`, `TileLayer`, `Marker` de `react-leaflet`
- Centro padrão: Luanda (-8.8383, 13.2343)
- OpenStreetMap como provedor de tiles
