// ============================================================================
// COFFEEMAP3D
// CONSULTA DE PROPIEDADES FISICOQUÍMICAS Y RECOMENDACIÓN DE FERTILIZACIÓN
// ============================================================================

// ============================================================================
// 1. DATOS DE ENTRADA
// ============================================================================
// v2: códigos de parcela COD_SOCIO-P01, -P02… y DNI a 8 dígitos
var parcelas = ee.FeatureCollection('projects/ee-ebarcas2404/assets/CoffeeMap3D/Parcelas_CoffeeMap3Dv2_DNI');
var area_estudio = ee.FeatureCollection('projects/ee-ebarcas2404/assets/CoffeeMap3D/Area_CoffeeMap3D');
var AreaEstudio = area_estudio.geometry();

// Resolución de trabajo (m) para todas las reducciones
var ESCALA = 10; 

// Proyección de los assets: todas las reducciones usan la misma grilla, así
// la tabla estadística y las leyendas de los mapas dan el mismo mín./máx.
var PROY = ee.Image('projects/ee-ebarcas2404/assets/CoffeeMap3D/prediction_uncertainty_30cm')
  .projection().atScale(ESCALA);


// ============================================================================
// 2. FUNCIÓN PARA CARGAR MAPAS DE UNA PROFUNDIDAD
// ============================================================================
// Cada asset prediction_uncertainty contiene las predicciones medias,
// desviación estándar, CV, Q25, Q75 e IQR.
//
// Para la visualización principal del aplicativo se utilizan las bandas
// *_mean.
//
// La función conserva tres estructuras:
//   imgs       = imágenes individuales por propiedad
//   soil       = ImageCollection para estadísticas
//   multibanda = imagen multibanda para consultas y visualización
// ============================================================================

function cargarProfundidad(imagenPrediccion) {

  // --------------------------------------------------------------------------
  // 2.1. Extraer las predicciones medias
  // --------------------------------------------------------------------------
  var imgs = {
    Arcilla: imagenPrediccion.select('Arcilla_mean').rename('b1')
      .set({Parametro: 'Arcilla (%)', Codigo: 'Arcilla', ID: 1}),
    Arena: imagenPrediccion.select('Arena_mean').rename('b1')
      .set({Parametro: 'Arena (%)', Codigo: 'Arena', ID: 2}),
    Limo: imagenPrediccion.select('Limo_mean').rename('b1')
      .set({Parametro: 'Limo (%)', Codigo: 'Limo', ID: 3}),
    MO: imagenPrediccion.select('MO_mean').rename('b1')
      .set({Parametro: 'Materia orgánica (%)', Codigo: 'MO', ID: 4}),
    N: imagenPrediccion.select('N_mean').rename('b1')
      .set({Parametro: 'Nitrógeno (%)', Codigo: 'N', ID: 5}),
    P: imagenPrediccion.select('P_mean').rename('b1')
      .set({Parametro: 'Fósforo (ppm)', Codigo: 'P', ID: 6}),
    K: imagenPrediccion.select('K_mean').rename('b1')
      .set({Parametro: 'Potasio (ppm)', Codigo: 'K', ID: 7}),
    pH: imagenPrediccion.select('pH_mean').rename('b1')
      .set({Parametro: 'pH', Codigo: 'pH', ID: 8}),
    CE: imagenPrediccion.select('CE_mean').rename('b1')
      .set({Parametro: 'Conductividad eléctrica (dS/m)', Codigo: 'CE', ID: 9}),
    Car: imagenPrediccion.select('Car_mean').rename('b1')
      .set({Parametro: 'Carbono (%)', Codigo: 'Car', ID: 10}),
    CIC: imagenPrediccion.select('CIC_mean').rename('b1')
      .set({Parametro: 'CIC  (meq/100)', Codigo: 'CIC', ID: 11}),
    Ca: imagenPrediccion.select('Ca_mean').rename('b1')
      .set({Parametro: 'Calcio  (meq/100)', Codigo: 'Ca', ID: 12}),
    Mg: imagenPrediccion.select('Mg_mean').rename('b1')
      .set({Parametro: 'Magnesio  (meq/100)', Codigo: 'Mg', ID: 13}),
    K_cmol: imagenPrediccion.select('K_cmol_mean').rename('b1')
      .set({Parametro: 'K intercambiable  (meq/100)', Codigo: 'K_cmol', ID: 14}),
    Na: imagenPrediccion.select('Na_mean').rename('b1')
      .set({Parametro: 'Sodio  (meq/100)', Codigo: 'Na', ID: 15}),
    Al: imagenPrediccion.select('Al_mean').rename('b1')
      .set({Parametro: 'Aluminio  (meq/100)', Codigo: 'Al', ID: 16})
  };


  // --------------------------------------------------------------------------
  // 2.2. ImageCollection para la tabla estadística
  // --------------------------------------------------------------------------
  var soil = ee.ImageCollection.fromImages([
    imgs.Arcilla, imgs.Arena, imgs.Limo, imgs.MO,
    imgs.N, imgs.P, imgs.K, imgs.pH,
    imgs.CE, imgs.Car, imgs.CIC,
    imgs.Ca, imgs.Mg, imgs.K_cmol, imgs.Na, imgs.Al
  ]);

  // --------------------------------------------------------------------------
  // 2.3. Imagen multibanda para consultas espaciales
  // --------------------------------------------------------------------------
  var multibanda = ee.Image.cat([
    imgs.Arcilla.rename('Arcilla'), imgs.Arena.rename('Arena'),
    imgs.Limo.rename('Limo'),       imgs.MO.rename('MO'),
    imgs.N.rename('N'),             imgs.P.rename('P'),
    imgs.K.rename('K'),             imgs.pH.rename('pH'),
    imgs.CE.rename('CE'),           imgs.Car.rename('Car'),
    imgs.CIC.rename('CIC'),         imgs.Ca.rename('Ca'),
    imgs.Mg.rename('Mg'),           imgs.K_cmol.rename('K_cmol'),
    imgs.Na.rename('Na'),           imgs.Al.rename('Al')
  ]);

  // --------------------------------------------------------------------------
  // 2.4. Salida
  // --------------------------------------------------------------------------
  return {
    imgs: imgs,
    soil: soil,
    multibanda: multibanda,
    // Imagen original completa (SD, CV, Q25, Q75, IQR)
    incertidumbre: imagenPrediccion
  };
}


// ============================================================================
// 3. MAPAS POR PROFUNDIDAD
// ============================================================================
var base = 'projects/ee-ebarcas2404/assets/CoffeeMap3D/';

var prediccion030  = ee.Image(base + 'prediction_uncertainty_30cm');
var prediccion3060 = ee.Image(base + 'prediction_uncertainty_60cm');
var prediccion6090 = ee.Image(base + 'prediction_uncertainty_90cm');

// Etiquetas de las opciones promedio
var PROM60 = 'Promedio (0–60 cm)';
var PROM   = 'Promedio (0–90 cm)';

// Promedios de las predicciones (para la consulta de propiedades)
var prediccionProm60 = ee.ImageCollection([
  prediccion030, prediccion3060
]).mean();

var prediccionProm = ee.ImageCollection([
  prediccion030, prediccion3060, prediccion6090
]).mean();

var datosProfundidad = {};
datosProfundidad['0–30 cm']  = cargarProfundidad(prediccion030);
datosProfundidad['30–60 cm'] = cargarProfundidad(prediccion3060);
datosProfundidad['60–90 cm'] = cargarProfundidad(prediccion6090);
datosProfundidad[PROM60]     = cargarProfundidad(prediccionProm60);
datosProfundidad[PROM]       = cargarProfundidad(prediccionProm);


// ============================================================================
// 3B. MODELO DE BALANCE DE FERTILIZACIÓN – CAFÉ EN PRODUCCIÓN
// ============================================================================
// Traducción de la hoja SHEET_COFEE.xlsx (Hoja1, filas 17–42):
//
//   Peso del suelo (t/ha)      = profundidad × DA × 10 000
//   Suministro elemental       N  = peso×1000 × MO% × %N_MO × %mineraliz. × meses/12
//                              P  = ppm × peso/1000
//                              K, Ca, Mg = cmol/kg × peso/100 × peso equivalente
//   Suministro fertilizante    = elemental × FC × disponibilidad
//   Demanda fertilizante       = kg/t × rendimiento × FC
//   Dosis                      = (demanda − suministro) ÷ eficiencia
//   Requerimiento (kg/ha)      = dosis × 1.55 (fruto + biomasa foliar)
//   Requerimiento a aplicar    = max(requerimiento, 0)
//   (Opcional) mantenimiento: ver PARAMS_FERT.mantenimiento_pct (desactivado)
//
// Unidades de las bandas: MO_mean (%), P_mean (ppm),
// K_cmol_mean, Ca_mean, Mg_mean (cmol/kg).
// Salidas en forma fertilizante: N, P2O5, K2O, CaO, MgO, S (kg/ha)
// ============================================================================

var PARAMS_FERT = {
  profundidad_m: 0.30,          // D17 (se sobrescribe con el espesor de cada capa)
  densidad_aparente: 1.5,       // D18 (t/m3), valor fijo de la hoja
  usarDAMapa: true,             // true = DA estimada por píxel; false = 1.5 fija
  pct_N_en_MO: 5,               // D20
  pct_mineralizacion_N: 1.75,   // D21
  permanencia_meses: 12,        // G9
  rendimiento_t_ha: 2,          // G8

  // Extracción del cultivo (kg de elemento / t de café) – G17:G22
  extraccion_kg_t: {N: 50, P: 10, K: 50, Ca: 5, Mg: 5, S: 6},

  // Factor de conversión a forma fertilizante – I17:I22
  FC: {N: 1, P: 2.29, K: 1.205, Ca: 1.4, Mg: 1.66, S: 1},

  // Factor de disponibilidad del suministro del suelo – D37:D42
  disponibilidad: {N: 1, P: 0.2, K: 0.4, Ca: 0.45, Mg: 0.2, S: 1},

  // Eficiencia del fertilizante (%) – G27:G32
  eficiencia_pct: {N: 60, P: 25, K: 70, Ca: 80, Mg: 80, S: 80},

  // Peso equivalente para cmol/kg -> kg/ha – C39:C41
  peso_equivalente: {K: 39, Ca: 20, Mg: 12},

  // Azufre disponible (ppm): no hay mapa, se usa el valor de la hoja (D32)
  S_ppm: 0,

  // Factor fruto + biomasa foliar – J37:J42
  factor_biomasa: 1.55,

  // Dosis de mantenimiento: si el requerimiento es ≤ 0 (el suelo cubre la
  // demanda), se aplica este % de la demanda del cultivo en forma fertilizante.
  // null = sin mantenimiento (se aplica 0).
  // Desactivado para todos los nutrientes: un requerimiento negativo de K
  // indica que el suelo cubre la demanda y la dosis a aplicar es 0.
  mantenimiento_pct: {N: null, P: null, K: null, Ca: null, Mg: null, S: null}
};

var NUTRIENTES = ['N', 'P', 'K', 'Ca', 'Mg', 'S'];

var NOMBRE_FERT = {N: 'N', P: 'P₂O₅', K: 'K₂O', Ca: 'CaO', Mg: 'MgO', S: 'S'};

// Densidad aparente por píxel (Rawls 1983; Manrique & Jones 1991), 0.9–1.7 t/m3
function estimarDA(img) {
  return img.expression('1.66 - 0.004*c - 0.002*s - 0.005*o', {
    c: img.select('Arcilla_mean'),
    s: img.select('Limo_mean'),
    o: img.select('MO_mean')
  }).clamp(0.9, 1.7).rename('BD');
}

// Dosis de mantenimiento (M) por píxel:
//   requerimiento ≤ 0  → M
//   requerimiento > 0  → requerimiento + M
function aplicarMantenimiento(req, M) {
  return req.max(0).add(M);
}

function calcularFertilizacion(img, p) {

  var BD = p.usarDAMapa
    ? estimarDA(img)
    : img.select('MO_mean').multiply(0).add(p.densidad_aparente).rename('BD');

  // Peso del suelo (D19) en kg/ha
  var pesoKg = BD.multiply(p.profundidad_m * 10000 * 1000).rename('Peso_suelo_kg');

  // Suministro en forma elemental (C37:C42), kg/ha
  var elemental = {
    N:  pesoKg.multiply(img.select('MO_mean').divide(100))
              .multiply((p.pct_N_en_MO / 100) *
                        (p.pct_mineralizacion_N / 100) *
                        (p.permanencia_meses / 12)),
    P:  img.select('P_mean').multiply(pesoKg.divide(1e6)),
    K:  img.select('K_cmol_mean').multiply(pesoKg.divide(1e5)).multiply(p.peso_equivalente.K),
    Ca: img.select('Ca_mean').multiply(pesoKg.divide(1e5)).multiply(p.peso_equivalente.Ca),
    Mg: img.select('Mg_mean').multiply(pesoKg.divide(1e5)).multiply(p.peso_equivalente.Mg),
    S:  pesoKg.divide(1e6).multiply(p.S_ppm)
  };

  var bandas = [BD];

  NUTRIENTES.forEach(function(n) {
    // D37:D42 – suministro en forma fertilizante
    var sum = elemental[n].multiply(p.FC[n] * p.disponibilidad[n]).rename(n + '_supply_f');
    // F37:F42 – demanda en forma fertilizante
    var demVal = p.extraccion_kg_t[n] * p.rendimiento_t_ha * p.FC[n];
    var dem = sum.multiply(0).add(demVal).rename(n + '_demand_f');
    // H37:H42 – dosis
    var dosis = dem.subtract(sum).divide(p.eficiencia_pct[n] / 100).rename(n + '_dose');
    // J37:J42 – requerimiento forma fertilizante
    var req = dosis.multiply(p.factor_biomasa).rename(n + '_req');
    // Negativo = el suelo cubre la demanda → 0 o dosis de mantenimiento
    var mant = p.mantenimiento_pct[n];
    // Mantenimiento: req ≤ 0 → M ; req > 0 → req + M
    var reqAplicar = (mant !== null && mant !== undefined)
      ? aplicarMantenimiento(req, demVal * mant / 100)
      : req.max(0);
    reqAplicar = reqAplicar.rename(n + '_req_aplicar');
    bandas.push(sum, dem, dosis, req, reqAplicar);
  });

  return ee.Image.cat(bandas).toFloat();
}

function paramsConProfundidad(baseParams, espesor) {
  var copia = {};
  for (var k in baseParams) { copia[k] = baseParams[k]; }
  copia.profundidad_m = espesor;
  return copia;
}

// Capas usadas para la recomendación (espesor de cada capa = 0.30 m)
var CAPAS_FERT = [
  {clave: '0–30 cm',  imagen: prediccion030,  espesor_m: 0.30},
  {clave: '30–60 cm', imagen: prediccion3060, espesor_m: 0.30},
  {clave: '60–90 cm', imagen: prediccion6090, espesor_m: 0.30}
];

var FERT = {};

CAPAS_FERT.forEach(function(c) {
  FERT[c.clave] = calcularFertilizacion(
    c.imagen,
    paramsConProfundidad(PARAMS_FERT, c.espesor_m)
  );
});

// Promedio ponderado por espesor (con espesores iguales = promedio simple)
var nombresBandasFert = FERT['0–30 cm'].bandNames();

function promedioCapas(capas) {
  var suma = capas.reduce(function(a, c) { return a + c.espesor_m; }, 0);
  return ee.ImageCollection(capas.map(function(c) {
    return FERT[c.clave].multiply(c.espesor_m / suma);
  })).sum().rename(nombresBandasFert).toFloat();
}

FERT[PROM60] = promedioCapas(CAPAS_FERT.slice(0, 2));   // 0–30 y 30–60 cm
FERT[PROM]   = promedioCapas(CAPAS_FERT);               // 0–30, 30–60 y 60–90 cm

// Orden de las profundidades en selector, capas del mapa y tablas
var CLAVES_FERT = ['0–30 cm', '30–60 cm', '60–90 cm', PROM60, PROM];

// Bandas que se resumen en las tablas
var BANDAS_RECOM = [];
NUTRIENTES.forEach(function(n) {
  BANDAS_RECOM.push(
    n + '_supply_f', n + '_demand_f', n + '_dose', n + '_req', n + '_req_aplicar'
  );
});

var palette_dosis = ['1a9850', '91cf60', 'd9ef8b', 'fee08b', 'fc8d59', 'd73027'];


// ============================================================================
// 3C. DENSIDAD APARENTE Y DOSIS EN LAS CAPAS DE CONSULTA
// ============================================================================
// Para cada profundidad (y el promedio) se agregan:
//   - DA (densidad aparente, g/cm³) a la tabla estadística y al mapa
//   - Requerimiento a aplicar de N, P2O5 y K2O como mapas seleccionables
// ============================================================================
CLAVES_FERT.forEach(function(k) {

  var d = datosProfundidad[k];
  var bd = FERT[k].select('BD');

  var imgDA = bd.rename('b1').set({
    Parametro: 'Densidad aparente (g/cm³)',
    Codigo: 'DA',
    ID: 17
  });

  d.imgs.DA = imgDA;
  d.soil = d.soil.merge(ee.ImageCollection([imgDA]));

  d.multibanda = d.multibanda.addBands(ee.Image.cat([
    bd.rename('DA'),
    FERT[k].select('N_req_aplicar').rename('Dosis_N'),
    FERT[k].select('P_req_aplicar').rename('Dosis_P2O5'),
    FERT[k].select('K_req_aplicar').rename('Dosis_K2O')
  ]));
});


// ============================================================================
// 3D. REPORTE PDF
// ============================================================================
// Página web (reporte_cafe.html) alojada en GitHub Pages (cuenta barbozars,
// repositorio coffeemap3d). Recibe los datos en la URL (#...), arma el
// reporte y descarga el PDF automáticamente.
var REPORTE_URL = 'https://barbozars.github.io/coffeemap3d/reporte_cafe.html';

// Datos del último cálculo (se completan a medida que terminan las consultas)
var REPORTE = {};

function reiniciarReporte() {
  REPORTE = {productor: REPORTE.productor, dni: REPORTE.dni,
             area_ha: REPORTE.area_ha, perimetro_m: REPORTE.perimetro_m,
             codigo_parcela: REPORTE.codigo_parcela, sector: REPORTE.sector};
  if (typeof reporteLink !== 'undefined') {
    reporteLink.style().set('shown', false);
    reporteEstado.setValue('');
  }
}


// ============================================================================
// 4. CONFIGURACIÓN
// ============================================================================
var profundidadActual = '0–30 cm';
var datosActuales = datosProfundidad[profundidadActual];

var currentAOI = null;
var currentFeature = null;

var palette_soil = ['2b53e2','43a2ca','90da96','fffa50','f1ca24','ff7f00','ff0000'];

// ----------------------------------------------------------------------------
// Estilos de texto unificados (títulos, textos y tablas)
// ----------------------------------------------------------------------------
var FUENTE = 'Roboto, Arial, sans-serif';
var COLOR_TEXTO = '#333333';
var COLOR_MARCA = '#5D4037';

function estilo(extra) {
  var s = {fontFamily: FUENTE, fontSize: '12px', color: COLOR_TEXTO};
  for (var k in extra) { s[k] = extra[k]; }
  return s;
}

var EST = {
  titulo:      estilo({fontSize: '25px', fontWeight: 'bold', color: COLOR_MARCA}),
  tituloPanel: estilo({fontSize: '18px', fontWeight: 'bold', color: COLOR_MARCA}),
  seccion:     estilo({fontSize: '14px', fontWeight: 'bold', color: COLOR_MARCA, margin: '14px 0 5px 0'}),
  subtitulo:   estilo({fontWeight: 'bold', color: COLOR_MARCA, margin: '10px 0 4px 0'}),
  etiqueta:    estilo({margin: '8px 0 2px 0'}),
  texto:       estilo({}),
  textoLargo:  estilo({whiteSpace: 'pre-wrap'}),
  negrita:     estilo({fontWeight: 'bold'}),
  nota:        estilo({fontSize: '11px', color: '#666666'})
};

var listaParametros = ['Arcilla','Arena','Limo','MO','N','P','K','pH',
                       'CE','Car','CIC','Ca','Mg','K_cmol','Na','Al',
                       'DA','Dosis_N','Dosis_P2O5','Dosis_K2O'];

var nombres = {
  Arcilla: 'Arcilla (%)',
  Arena: 'Arena (%)',
  Limo: 'Limo (%)',
  MO: 'Materia orgánica (%)',
  N: 'Nitrógeno',
  P: 'Fósforo',
  K: 'Potasio',
  pH: 'pH',
  CE: 'Conductividad eléctrica',
  Car: 'Carbono',
  CIC: 'CIC',
  Ca: 'Calcio',
  Mg: 'Magnesio',
  K_cmol: 'K intercambiable',
  Na: 'Sodio',
  Al: 'Aluminio',
  DA: 'Densidad aparente (g/cm³)',
  Dosis_N: 'Requerimiento N (kg/ha)',
  Dosis_P2O5: 'Requerimiento P₂O₅ (kg/ha)',
  Dosis_K2O: 'Requerimiento K₂O (kg/ha)'
};

// Paleta según el tipo de mapa
function paletaDe(key) {
  return key.indexOf('Dosis_') === 0 ? palette_dosis : palette_soil;
}


// ============================================================================
// 5. MAPA
// ============================================================================
ui.root.clear();

var map = ui.Map();
map.setOptions('SATELLITE');
map.setControlVisibility({
  layerList: true,
  fullscreenControl: true,
  zoomControl: true,
  mapTypeControl: true,
  scaleControl: true
});
map.style().set({cursor: 'crosshair', stretch: 'both'});


// ============================================================================
// 6. ÁREA DE ESTUDIO
// ============================================================================
var areaOutline = ee.Image().byte().paint({
  featureCollection: area_estudio,
  color: 1,
  width: 3
});

function mostrarAreaEstudio() {
  currentAOI = null;
  currentFeature = null;
  map.layers().reset();
  map.addLayer(areaOutline, {palette: ['FF0000']}, 'Área de estudio');
  map.centerObject(AreaEstudio, 11);
}


// ============================================================================
// 7. DRAWING TOOLS
// ============================================================================
var drawingTools = map.drawingTools();
drawingTools.setShown(false);
while (drawingTools.layers().length() > 0) {
  drawingTools.layers().remove(drawingTools.layers().get(0));
}

var geometryLayer = ui.Map.GeometryLayer({
  geometries: null,
  name: 'Selección',
  color: '23cba7'
});
drawingTools.layers().add(geometryLayer);

function clearGeometry() {
  var geometries = drawingTools.layers().get(0).geometries();
  while (geometries.length() > 0) {
    geometries.remove(geometries.get(0));
  }
}

function detenerDibujo() {
  drawingTools.stop();
  drawingTools.setShape(null);
}

function limpiarSeleccion() {
  detenerDibujo();
  clearGeometry();

  productorLabel.setValue('Productor: —');
  dniLabel.setValue('DNI: —');
  parcelaLabel.setValue('Código de parcela: —');
  sectorLabel.setValue('Sector: —');
  ocultarSelectorParcelas();
  productorSelect.style().set('shown', false);
  areaLabel.setValue('Área: — ha');
  perimeterLabel.setValue('Perímetro: — m');

  REPORTE = {};
  reiniciarReporte();

  tablaPanel.clear();
  miniMapPanel.clear();
  recomTablaPanel.clear();
  recomDetallePanel.clear();
  recomMiniMapPanel.clear();
  recomDetalleTitulo.setValue('Balance de nutrientes');
  recomMiniTitulo.setValue('Distribución espacial del requerimiento');

  recomendacionLabel.setValue('Seleccione una parcela o dibuje una geometría.');

  mostrarAreaEstudio();
  showParameter();
}

function drawRectangle() { clearGeometry(); drawingTools.setShape('rectangle'); drawingTools.draw(); }
function drawPolygon()   { clearGeometry(); drawingTools.setShape('polygon');   drawingTools.draw(); }
function drawPoint()     { clearGeometry(); drawingTools.setShape('point');     drawingTools.draw(); }


// ============================================================================
// 8. PANEL IZQUIERDO
// ============================================================================
var productorBox = ui.Textbox({placeholder: 'Parte del nombre y Enter (ej.: silvia ocampo)',
                               style: {stretch: 'horizontal'}});
// Lista desplegable con los productores que coinciden con lo escrito
var productorSelect = ui.Select({placeholder: 'Productores encontrados...',
                                 style: {stretch: 'horizontal', shown: false}});
var busquedaLabel = ui.Label('', estilo({fontSize: '11px', color: '#666666', margin: '2px 8px'}));
var dniBox = ui.Textbox({placeholder: 'DNI...', style: {stretch: 'horizontal'}});

var productorLabel = ui.Label('Productor: —', EST.texto);
var dniLabel = ui.Label('DNI: —', EST.texto);
var areaLabel = ui.Label('Área: — ha', EST.texto);
var perimeterLabel = ui.Label('Perímetro: — m', EST.texto);
var parcelaLabel = ui.Label('Código de parcela: —', EST.texto);
var sectorLabel = ui.Label('Sector: —', EST.texto);
var estadoLabel = ui.Label('', EST.nota);

// Selector cuando la búsqueda encuentra varias parcelas
var parcelaSelectTitulo = ui.Label('Seleccione la parcela', estilo({fontWeight: 'bold', color: COLOR_MARCA,
                                   margin: '8px 0 2px 0', shown: false}));
var parcelaSelect = ui.Select({placeholder: 'Parcelas encontradas...',
                               style: {stretch: 'horizontal', shown: false}});
var resultadoBusqueda = null;   // FeatureCollection de la última búsqueda

var buscarProductorBtn = ui.Button({label: 'Buscar por productor', style: {stretch: 'horizontal'}});
var buscarDniBtn = ui.Button({label: 'Buscar por DNI', style: {stretch: 'horizontal'}});

var reporteBtn = ui.Button({label: '📄 Generar reporte PDF', style: {stretch: 'horizontal'}});
var reporteEstado = ui.Label('', EST.nota);
var reporteLink = ui.Label('', estilo({fontWeight: 'bold', color: COLOR_MARCA, fontSize: '13px',
                                       shown: false, margin: '4px 8px'}));

var leftPanel = ui.Panel({
  widgets: [
    ui.Label('CoffeeMap3D', EST.titulo),
    ui.Label('Mapeo tridimensional de propiedades fisicoquímicas de suelos cafetaleros', EST.nota),

    ui.Label('Búsqueda de parcela', EST.seccion),
    ui.Label('Nombre del productor', EST.etiqueta),
    productorBox,
    productorSelect,
    buscarProductorBtn,
    busquedaLabel,
    ui.Label('DNI', EST.etiqueta),
    dniBox,
    buscarDniBtn,

    ui.Label('Información de la parcela', EST.seccion),
    productorLabel,
    dniLabel,
    parcelaLabel,
    sectorLabel,
    areaLabel,
    perimeterLabel,
    estadoLabel,
    parcelaSelectTitulo,
    parcelaSelect,

    ui.Label('Reporte', EST.seccion),
    reporteBtn,
    reporteEstado,
    reporteLink,

    ui.Label('Consulta mediante dibujo', EST.seccion),
    ui.Button({label: '⬛ Rectángulo',      onClick: drawRectangle,    style: {stretch: 'horizontal'}}),
    ui.Button({label: '🔺 Polígono',        onClick: drawPolygon,      style: {stretch: 'horizontal'}}),
    ui.Button({label: '📍 Punto',           onClick: drawPoint,        style: {stretch: 'horizontal'}}),
    ui.Button({label: '⏹ Finalizar dibujo', onClick: detenerDibujo,    style: {stretch: 'horizontal'}}),
    ui.Button({label: '✖ Limpiar selección', onClick: limpiarSeleccion, style: {stretch: 'horizontal'}})
  ],
  style: {width: '280px', padding: '10px', backgroundColor: '#ffffff'}
});


// ============================================================================
// 9. PANEL DERECHO
// ============================================================================
var profundidadSelect = ui.Select({
  items: CLAVES_FERT,
  value: '0–30 cm',
  style: {stretch: 'horizontal'}
});

var parameterSelect = ui.Select({
  items: listaParametros.map(function(k) { return {label: nombres[k], value: k}; }),
  value: 'pH',
  style: {stretch: 'horizontal'}
});

var tablaPanel = ui.Panel();

var miniMapPanel = ui.Panel({
  layout: ui.Panel.Layout.flow('horizontal', true),
  style: {stretch: 'horizontal'}
});

var recomendacionLabel = ui.Label('Seleccione una parcela o dibuje una geometría.', EST.textoLargo);

var estiloSubtitulo = EST.subtitulo;

var recomTablaPanel = ui.Panel({style: {stretch: 'horizontal'}});

var recomDetalleTitulo = ui.Label('Balance de nutrientes', estiloSubtitulo);
var recomDetallePanel = ui.Panel({style: {stretch: 'horizontal'}});

var recomMiniTitulo = ui.Label('Distribución espacial del requerimiento', estiloSubtitulo);
var recomMiniMapPanel = ui.Panel({
  layout: ui.Panel.Layout.flow('horizontal', true),
  style: {stretch: 'horizontal'}
});

var rightPanel = ui.Panel({
  widgets: [
    ui.Label('Propiedades del suelo', EST.tituloPanel),
    ui.Label('Profundidad', EST.etiqueta),
    profundidadSelect,
    ui.Label('Mapa a visualizar', EST.etiqueta),
    parameterSelect,
    ui.Label('El mapa incluye una capa por profundidad y los promedios 0–60 y 0–90 cm; ' +
             'puede alternarlas en el panel de capas del mapa.', EST.nota),

    ui.Label('Estadísticas del área seleccionada', EST.seccion),
    tablaPanel,

    ui.Label('Distribución espacial de N, P, K y pH', EST.seccion),
    miniMapPanel,

    ui.Label('Recomendación de fertilización', EST.seccion),
    recomendacionLabel,
    ui.Label('Requerimiento a aplicar por profundidad (kg/ha, forma fertilizante)', estiloSubtitulo),
    recomTablaPanel,
    recomDetalleTitulo,
    recomDetallePanel,
    recomMiniTitulo,
    recomMiniMapPanel
  ],
  style: {width: '430px', padding: '10px', backgroundColor: '#ffffff'}
});


// ============================================================================
// 10. PANELES ACOPLADOS
// ============================================================================
var mainLayout = ui.Panel({
  widgets: [leftPanel, map, rightPanel],
  layout: ui.Panel.Layout.flow('horizontal'),
  style: {stretch: 'both'}
});

ui.root.widgets().reset([mainLayout]);


// ============================================================================
// 11. VISUALIZACIÓN
// ============================================================================
function getImage(key) {
  return datosActuales.multibanda.select(key).rename('var');
}

// ----------------------------------------------------------------------------
// Leyenda del mapa principal
// ----------------------------------------------------------------------------
function paramsBarra(paleta) {
  return {bbox: [0, 0, 1, 0.1], dimensions: '200x12', format: 'png',
          min: 0, max: 1, palette: paleta};
}

var leyendaTitulo = ui.Label('', EST.negrita);

var leyendaBarra = ui.Thumbnail({
  image: ee.Image.pixelLonLat().select(0),
  params: paramsBarra(palette_soil),
  style: {stretch: 'horizontal', margin: '4px 0', maxHeight: '14px'}
});

var leyendaMin = ui.Label('', EST.nota);
var leyendaMax = ui.Label('', estilo({fontSize: '11px', color: '#666666',
                                      textAlign: 'right', stretch: 'horizontal'}));

var leyendaNota = ui.Label('', EST.nota);

var leyenda = ui.Panel({
  widgets: [
    leyendaTitulo,
    leyendaBarra,
    ui.Panel([leyendaMin, leyendaMax], ui.Panel.Layout.flow('horizontal'),
             {stretch: 'horizontal'}),
    leyendaNota
  ],
  style: {position: 'bottom-left', padding: '8px', width: '240px', shown: false}
});

map.add(leyenda);

// Botón para ocultar / mostrar el panel derecho (más espacio para el mapa)
var panelDerechoVisible = true;
var togglePanelBtn = ui.Button({
  label: 'Ocultar panel ▶',
  style: {position: 'top-right', padding: '0', margin: '40px 4px 0 0'},
  onClick: function() {
    panelDerechoVisible = !panelDerechoVisible;
    rightPanel.style().set('shown', panelDerechoVisible);
    togglePanelBtn.setLabel(panelDerechoVisible ? 'Ocultar panel ▶' : '◀ Mostrar panel');
  }
});
map.add(togglePanelBtn);

function actualizarLeyenda(titulo, vmin, vmax, paleta) {
  leyendaTitulo.setValue(titulo);
  leyendaBarra.setParams(paramsBarra(paleta));
  leyendaMin.setValue(fmt(vmin, 2));
  leyendaMax.setValue(fmt(vmax, 2));
  leyendaNota.setValue('Escala común para todas las profundidades. Visible: ' +
                       profundidadActual);
  leyenda.style().set('shown', true);
}


// ============================================================================
// 12. MOSTRAR MAPA POR PROFUNDIDAD
// ============================================================================
// Se agrega una capa por profundidad (0–30, 30–60, 60–90 cm) y los
// promedios 0–60 y 0–90 cm.
// Solo la profundidad seleccionada queda visible; las demás se activan en el
// panel de capas. Todas comparten la misma escala de colores.
// Sin geometría seleccionada se muestra toda el área de estudio.
// ============================================================================
var contadorMapa = 0;   // evita que una respuesta antigua sobrescriba el mapa

function showParameter() {

  var key = parameterSelect.getValue();
  var paleta = paletaDe(key);
  var region = (currentAOI !== null) ? currentAOI : AreaEstudio;
  var aoi = currentAOI;
  var solicitud = ++contadorMapa;

  var capas = CLAVES_FERT.map(function(k) {
    return datosProfundidad[k].multibanda.select(key);
  });

  // Rango común de todas las profundidades en el área de estudio
  var apilada = ee.Image.cat(capas.map(function(img, i) {
    return img.rename('d' + i);
  }));

  var stats = apilada.reduceRegion({
    reducer: ee.Reducer.minMax(),
    geometry: AreaEstudio,
    crs: PROY,
    scale: ESCALA,
    bestEffort: true,
    maxPixels: 1e13,
    tileScale: 4
  });

  stats.evaluate(function(s, error) {

    if (solicitud !== contadorMapa) {
      return;
    }

    if (error || !s) {
      estadoLabel.setValue('No se pudo cargar el mapa: ' + error);
      return;
    }

    var mins = [];
    var maxs = [];
    CLAVES_FERT.forEach(function(k, i) {
      var a = s['d' + i + '_min'];
      var b = s['d' + i + '_max'];
      if (a !== null && a !== undefined) {
        mins.push(a);
        maxs.push(b);
      }
    });

    if (mins.length === 0) {
      return;
    }

    var vmin = Math.min.apply(null, mins);
    var vmax = Math.max.apply(null, maxs);
    var visMax = (vmax > vmin) ? vmax : vmin + 1;

    var vis = {min: vmin, max: visMax, palette: paleta};

    map.layers().reset();

    if (aoi === null) {
      map.addLayer(areaOutline, {palette: ['FF0000']}, 'Área de estudio');
    }

    CLAVES_FERT.forEach(function(k, i) {
      map.addLayer(
        capas[i].clip(region),
        vis,
        nombres[key] + ' – ' + k,
        k === profundidadActual
      );
    });

    if (aoi !== null) {
      var outlineAOI = ee.Image().byte().paint({
        featureCollection: ee.FeatureCollection([ee.Feature(aoi)]),
        color: 1,
        width: 3
      });
      map.addLayer(outlineAOI, {palette: ['FF00FF']}, 'Área seleccionada');   // magenta
    }

    actualizarLeyenda(nombres[key], vmin, vmax, paleta);
  });
}


// ============================================================================
// 13. ÁREA Y PERÍMETRO
// ============================================================================
function updateGeometryInfo(geometry) {
  ee.Dictionary({
    area: geometry.area(10).divide(10000),
    perimetro: geometry.perimeter(10)
  }).evaluate(function(r) {
    areaLabel.setValue('Área: ' + Number(r.area).toFixed(2) + ' ha');
    perimeterLabel.setValue('Perímetro: ' + Number(r.perimetro).toFixed(2) + ' m');
    REPORTE.area_ha = r.area;
    REPORTE.perimetro_m = r.perimetro;
  });
}


// ============================================================================
// 14. TABLA ESTADÍSTICA
// ============================================================================
function updateStatistics(geometry) {

  tablaPanel.clear();
  reiniciarReporte();

  var reducer = ee.Reducer.mean()
    .combine(ee.Reducer.min(), '', true)
    .combine(ee.Reducer.max(), '', true);

  var statistics = datosActuales.soil.map(function(image) {
    var stats = image.reduceRegion({
      reducer: reducer,
      geometry: geometry,
      crs: PROY,
    scale: ESCALA,
      bestEffort: true,
      maxPixels: 1e13,
      tileScale: 4
    });
    return ee.Feature(null, stats).set({
      Parametro: image.get('Parametro'),
      ID: image.get('ID')
    });
  }).sort('ID');

  // Tabla con el mismo formato que las tablas de recomendación
  tablaPanel.add(ui.Label('Calculando estadísticas...', EST.nota));
  var claveStats = profundidadActual;

  statistics.evaluate(function(fc, error) {

    // Ignorar resultados de una profundidad anterior
    if (claveStats !== profundidadActual) {
      return;
    }

    tablaPanel.clear();

    if (error || !fc) {
      tablaPanel.add(ui.Label('No se pudieron calcular las estadísticas.', EST.nota));
      return;
    }

    var filas = fc.features.map(function(ft) {
      var p = ft.properties;
      return [p.Parametro, fmt(p.b1_min, 2), fmt(p.b1_mean, 2), fmt(p.b1_max, 2)];
    });

    var encabezados = ['Parámetro', 'Mínimo', 'Promedio', 'Máximo'];

    tablaPanel.add(crearTabla(
      encabezados,
      filas,
      ['160px', '70px', '70px', '70px']
    ));

    REPORTE.estadisticas = {profundidad: claveStats, encabezados: encabezados, filas: filas};
  });

  // Recomendación de fertilización para la misma geometría
  generarRecomendacion(geometry);
}


// ============================================================================
// 15. MINIATURAS
// ============================================================================
// Miniatura genérica: img debe tener una sola banda llamada 'var'
function crearMiniMapaImagen(img, titulo, paleta, geometry, unidades) {

  var container = ui.Panel({
    style: {width: '48%', margin: '2px', padding: '4px', border: '1px solid #cccccc'}
  });

  container.add(ui.Label(titulo, EST.negrita));

  var estad = img.reduceRegion({
    reducer: ee.Reducer.minMax(),
    geometry: geometry,
    crs: PROY,
    scale: ESCALA,
    bestEffort: true,
    maxPixels: 1e13
  });

  estad.evaluate(function(e, error) {

    if (error || !e || e.var_min === null || e.var_min === undefined) {
      container.add(ui.Label('Sin datos en el área seleccionada.', EST.nota));
      return;
    }

    var vmin = e.var_min;
    var vmax = e.var_max;
    var visMax = (vmax > vmin) ? vmax : vmin + 1;   // evita rango nulo (p. ej. dosis = 0)

    var miniatura = ui.Thumbnail({
      image: img.clip(geometry).visualize({min: vmin, max: visMax, palette: paleta}),
      params: {region: geometry, dimensions: 180, format: 'PNG'},
      style: {maxWidth: '180px', height: '140px', margin: '0 auto'}
    });

    container.add(miniatura);

    container.add(ui.Label(
      Number(vmin).toFixed(2) + '      ' +
      Number((vmin + vmax) / 2).toFixed(2) + '      ' +
      Number(vmax).toFixed(2) +
      (unidades ? '  ' + unidades : ''),
      EST.nota
    ));
  });

  return container;
}

// Miniaturas de propiedades del suelo
function crearMiniMapa(key) {
  return crearMiniMapaImagen(getImage(key), nombres[key], palette_soil, currentAOI);
}

function actualizarMiniMapas() {
  miniMapPanel.clear();
  if (currentAOI === null) {
    return;
  }
  miniMapPanel.add(crearMiniMapa('N'));
  miniMapPanel.add(crearMiniMapa('P'));
  miniMapPanel.add(crearMiniMapa('K'));
  miniMapPanel.add(crearMiniMapa('pH'));
}

// Miniaturas de dosis recomendadas (profundidad seleccionada)
function actualizarMiniMapasRecom(geometry) {

  recomMiniMapPanel.clear();
  recomMiniTitulo.setValue('Distribución espacial del requerimiento – ' + profundidadActual);

  var img = FERT[profundidadActual];

  ['N', 'P', 'K'].forEach(function(n) {
    recomMiniMapPanel.add(crearMiniMapaImagen(
      img.select(n + '_req_aplicar').rename('var'),
      NOMBRE_FERT[n] + ' a aplicar (kg/ha)',
      palette_dosis,
      geometry,
      'kg/ha'
    ));
  });
}


// ============================================================================
// 16. RECOMENDACIÓN DE FERTILIZACIÓN
// ============================================================================
// Balance oferta–demanda por píxel (sección 3B) resumido para la geometría:
//   - Tabla de requerimiento a aplicar (6 nutrientes) por profundidad y promedio
//   - Tabla de balance (oferta, demanda, dosis, requerimiento) de la profundidad
//   - Necesidad de cal 
//   - Miniaturas del requerimiento de N, P2O5 y K2O
// ============================================================================

function fmt(v, dec) {
  if (v === null || v === undefined || isNaN(v)) {
    return '—';
  }
  return Number(v).toFixed(dec === undefined ? 1 : dec);
}

// Tabla simple construida con widgets
function crearTabla(encabezados, filas, anchos) {

  var tabla = ui.Panel({
    style: {stretch: 'horizontal', border: '1px solid #cccccc', margin: '2px 0'}
  });

  function crearFila(valores, esEncabezado, fondo) {
    var celdas = valores.map(function(v, i) {
      return ui.Label(String(v), estilo({
        width: anchos[i],
        margin: '3px 3px',
        fontSize: '11.5px',
        fontWeight: esEncabezado ? 'bold' : 'normal',
        color: esEncabezado ? COLOR_MARCA : COLOR_TEXTO,
        textAlign: i === 0 ? 'left' : 'right',
        backgroundColor: fondo
      }));
    });
    return ui.Panel(celdas, ui.Panel.Layout.flow('horizontal'),
      {backgroundColor: fondo, stretch: 'horizontal', margin: '0'});
  }

  tabla.add(crearFila(encabezados, true, '#EFEBE9'));
  filas.forEach(function(f, j) {
    tabla.add(crearFila(f, false, j % 2 ? '#FAFAFA' : '#FFFFFF'));
  });

  return tabla;
}

// Necesidad de cal (hoja SHEET_COFEE
//   CIC efectiva        = (Al + H) + Ca + Mg + K + Na
//   Saturación de bases = bases / CIC × 100
//   Cal (t/ha)          = (sat. objetivo − sat. bases) × CIC / 100 × 100 / VNRT
var PARAMS_CAL = {saturacion_objetivo: 70, vnrt: 100};

function calcularCal(s) {
  var vals = [s.Al, s.Ca, s.Mg, s.K_cmol, s.Na];
  for (var i = 0; i < vals.length; i++) {
    if (vals[i] === null || vals[i] === undefined) {
      return null;
    }
  }
  var bases = s.Ca + s.Mg + s.K_cmol + s.Na;
  var cic = s.Al + bases;
  if (cic <= 0) {
    return null;
  }
  var satBases = bases / cic * 100;
  var tHa = ((PARAMS_CAL.saturacion_objetivo - satBases) * cic / 100) *
            (100 / PARAMS_CAL.vnrt);
  return {cic: cic, satBases: satBases, kgHa: tHa * 1000};
}

function generarRecomendacion(geometry) {

  var claveActual = profundidadActual;

  recomTablaPanel.clear();
  recomDetallePanel.clear();
  recomendacionLabel.setValue('Calculando recomendación...');
  recomDetalleTitulo.setValue('Balance de nutrientes – ' + claveActual + ' (kg/ha)');

  // Promedios de todas las bandas de fertilización para cada profundidad
  var statsFert = {};
  CLAVES_FERT.forEach(function(k) {
    statsFert[k] = FERT[k].select(BANDAS_RECOM).reduceRegion({
      reducer: ee.Reducer.mean(),
      geometry: geometry,
      crs: PROY,
    scale: ESCALA,
      bestEffort: true,
      maxPixels: 1e13,
      tileScale: 4
    });
  });

  // Propiedades de referencia de la profundidad seleccionada
  var statsSuelo = datosActuales.multibanda
    .select(['pH', 'Al', 'MO', 'Ca', 'Mg', 'K_cmol', 'Na']).reduceRegion({
    reducer: ee.Reducer.mean(),
    geometry: geometry,
    crs: PROY,
    scale: ESCALA,
    bestEffort: true,
    maxPixels: 1e13,
    tileScale: 4
  });

  ee.Dictionary({
    fert: ee.Dictionary(statsFert),
    suelo: statsSuelo
  }).evaluate(function(r, error) {

    // Si el usuario cambió de profundidad mientras se calculaba, ignorar
    if (claveActual !== profundidadActual) {
      return;
    }

    if (error || !r) {
      recomendacionLabel.setValue('No se pudo calcular la recomendación: ' + error);
      return;
    }

    var f = r.fert;
    var s = r.suelo;
    var actual = f[claveActual];

    // ---------------------------------------------------------
    // Tabla 1: requerimiento a aplicar por profundidad
    // ---------------------------------------------------------
    var filasProf = CLAVES_FERT.map(function(k) {
      return [k].concat(NUTRIENTES.map(function(n) {
        return fmt(f[k][n + '_req_aplicar']);
      }));
    });

    var encProf = ['Profundidad'].concat(NUTRIENTES.map(function(n) { return NOMBRE_FERT[n]; }));

    recomTablaPanel.add(crearTabla(
      encProf,
      filasProf,
      ['100px', '43px', '43px', '43px', '43px', '43px', '43px']
    ));

    // ---------------------------------------------------------
    // Tabla 2: balance para la profundidad seleccionada
    // ---------------------------------------------------------
    var filasBalance = NUTRIENTES.map(function(n) {
      return [
        NOMBRE_FERT[n],
        fmt(actual[n + '_supply_f']),
        fmt(actual[n + '_demand_f']),
        fmt(actual[n + '_dose']),
        fmt(actual[n + '_req']),
        fmt(actual[n + '_req_aplicar'])
      ];
    });

    var encBalance = ['Nutriente', 'Oferta', 'Demanda', 'Dosis', 'Requerim.', 'A aplicar'];

    recomDetallePanel.add(crearTabla(
      encBalance,
      filasBalance,
      ['50px', '60px', '60px', '60px', '66px', '60px']
    ));
    recomDetallePanel.add(ui.Label(
      'Oferta = suministro del suelo × FC × disponibilidad.  ' +
      'Dosis = (demanda − oferta) ÷ eficiencia.  ' +
      'Requerimiento = dosis × ' + PARAMS_FERT.factor_biomasa +
      ' (fruto + biomasa foliar). Valores negativos: el suelo cubre la demanda ' +
      'y la cantidad a aplicar es 0.',
      EST.nota));

    // ---------------------------------------------------------
    // Texto de recomendación
    // ---------------------------------------------------------
    var texto = '';
    texto += 'Profundidad de referencia: ' + claveActual +
             '  |  Rendimiento esperado: ' + PARAMS_FERT.rendimiento_t_ha + ' t/ha\n';
    texto += 'Requerimiento a aplicar (promedio del área, forma fertilizante):\n';
    texto += '   N: ' + fmt(actual.N_req_aplicar) + ' kg/ha' +
             '  |  P₂O₅: ' + fmt(actual.P_req_aplicar) + ' kg/ha' +
             '  |  K₂O: ' + fmt(actual.K_req_aplicar) + ' kg/ha\n';
    texto += '   CaO: ' + fmt(actual.Ca_req_aplicar) + ' kg/ha' +
             '  |  MgO: ' + fmt(actual.Mg_req_aplicar) + ' kg/ha' +
             '  |  S: ' + fmt(actual.S_req_aplicar) + ' kg/ha\n\n';

    var ph = s.pH;
    if (ph !== null && ph !== undefined) {
      texto += 'pH promedio: ' + fmt(ph, 2) +
               '  |  Al: ' + fmt(s.Al, 2) +
               '  |  MO: ' + fmt(s.MO, 2) + ' %\n';
    }

    // Necesidad de cal (hoja, filas 44–47)
    var cal = calcularCal(s);
    if (cal !== null) {
      texto += 'CIC efectiva: ' + fmt(cal.cic, 2) + ' cmol/kg' +
               '  |  Saturación de bases: ' + fmt(cal.satBases, 1) + ' %\n';
      if (cal.kgHa > 0) {
        texto += '• Cal (VNRT ' + PARAMS_CAL.vnrt + ' %): ' + fmt(cal.kgHa, 0) +
                 ' kg/ha para llevar la saturación de bases a ' +
                 PARAMS_CAL.saturacion_objetivo + ' %.\n';
      } else {
        texto += '• La saturación de bases supera el ' + PARAMS_CAL.saturacion_objetivo +
                 ' %: no es necesario aplicar cal.\n';
      }
    }

    NUTRIENTES.forEach(function(n) {
      var req = actual[n + '_req'];
      if (req !== null && req !== undefined && req <= 0) {
        var mant = PARAMS_FERT.mantenimiento_pct[n];
        if (mant !== null && mant !== undefined) {
          texto += '• ' + NOMBRE_FERT[n] + ': el suelo cubre la demanda; se aplica ' +
                   'dosis de mantenimiento (' + mant + ' % de ' +
                   fmt(actual[n + '_demand_f']) + ' = ' +
                   fmt(actual[n + '_demand_f'] * mant / 100) + ' kg/ha).\n';
        } else {
          texto += '• ' + NOMBRE_FERT[n] + ': el suelo cubre la demanda estimada; ' +
                   'no se requiere aplicación.\n';
        }
      }
    });

    if (PARAMS_FERT.S_ppm === 0) {
      texto += '• S: sin mapa de azufre, se asume suministro del suelo = 0.\n';
    }

    texto += '\nModelo de balance.';

    recomendacionLabel.setValue(texto);

    REPORTE.recom = {
      profundidad: claveActual,
      porProfundidad: {encabezados: encProf, filas: filasProf},
      balance: {encabezados: encBalance, filas: filasBalance},
      texto: texto,
      suelo: {pH: s.pH, Al: s.Al, MO: s.MO,
              cic: cal ? cal.cic : null, satBases: cal ? cal.satBases : null,
              cal_kg: cal ? Math.max(cal.kgHa, 0) : null}
    };
    reporteEstado.setValue('Cálculos listos: puede generar el reporte PDF.');
  });

  actualizarMiniMapasRecom(geometry);
}


// ============================================================================
// 16B. GENERAR REPORTE PDF
// ============================================================================
// Reúne tablas, recomendación y miniaturas (URLs de getThumbURL) de la
// profundidad seleccionada y crea un enlace a la página del reporte.
// Al abrir el enlace, la página descarga el PDF automáticamente.
// ============================================================================
var contadorReporte = 0;

function fechaHoy() {
  var d = new Date();
  function dos(n) { return (n < 10 ? '0' : '') + n; }
  return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
}

function generarReporte() {

  if (currentAOI === null) {
    reporteEstado.setValue('Seleccione una parcela o dibuje una geometría.');
    return;
  }

  var prof = profundidadActual;

  if (!REPORTE.estadisticas || !REPORTE.recom ||
      REPORTE.estadisticas.profundidad !== prof || REPORTE.recom.profundidad !== prof) {
    reporteEstado.setValue('Espere a que terminen los cálculos y vuelva a intentarlo.');
    return;
  }

  var aoi = currentAOI;
  var solicitud = ++contadorReporte;

  reporteLink.style().set('shown', false);
  reporteEstado.setValue('Preparando mapas del reporte...');

  // Miniaturas: requerimiento a aplicar (N, P2O5, K2O) y suelo (N, P, K, pH)
  var mapas = [];
  ['N', 'P', 'K'].forEach(function(n) {
    mapas.push({grupo: 'dosis', titulo: NOMBRE_FERT[n] + ' a aplicar (kg/ha)',
                img: FERT[prof].select(n + '_req_aplicar'),
                paleta: palette_dosis, unidades: 'kg/ha'});
  });
  ['N', 'P', 'K', 'pH'].forEach(function(k) {
    mapas.push({grupo: 'suelo', titulo: nombres[k],
                img: datosProfundidad[prof].multibanda.select(k),
                paleta: palette_soil, unidades: ''});
  });

  // Mín./máx. de cada mapa por separado (igual que la tabla estadística)
  var rangos = {};
  mapas.forEach(function(m, i) {
    var r = m.img.rename('v').reduceRegion({
      reducer: ee.Reducer.minMax(),
      geometry: aoi,
      crs: PROY,
      scale: ESCALA,
      maxPixels: 1e13,
      tileScale: 4
    });
    rangos['m' + i + '_min'] = r.get('v_min');
    rangos['m' + i + '_max'] = r.get('v_max');
  });

  ee.Dictionary(rangos).evaluate(function(s, error) {

    if (solicitud !== contadorReporte) {
      return;
    }
    if (error || !s) {
      reporteEstado.setValue('No se pudieron preparar los mapas: ' + error);
      return;
    }

    var pendientes = mapas.length + 2;   // + centroide + mapa de ubicación
    var extra = {centroide: null, mapaUbicacion: null};

    function terminar() {
      pendientes -= 1;
      if (pendientes > 0 || solicitud !== contadorReporte) {
        return;
      }
      construirEnlaceReporte(prof, mapas, extra);
    }

    // Centroide de la parcela (WGS84)
    aoi.centroid(1).coordinates().evaluate(function(c, err) {
      if (!err && c) { extra.centroide = {lon: c[0], lat: c[1]}; }
      terminar();
    });

    // Mapa de ubicación: mediana Sentinel-2 (último año, nubes < 20 %) + contorno
    var marco = aoi.buffer(60, 5).bounds(5);
    var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
      .filterBounds(marco)
      .filterDate(ee.Date(Date.now()).advance(-1, 'year'), ee.Date(Date.now()))
      .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20))
      .median()
      .visualize({bands: ['B4', 'B3', 'B2'], min: 0, max: 1800, gamma: 1.2});
    var contorno = ee.Image().byte()
      .paint(ee.FeatureCollection([ee.Feature(aoi)]), 1, 3)
      .visualize({palette: ['FFFF00']});
    ee.ImageCollection([s2, contorno]).mosaic()
      .getThumbURL({region: marco, dimensions: 640, format: 'jpg'}, function(url, err) {
        extra.mapaUbicacion = err ? null : url;
        terminar();
      });

    mapas.forEach(function(m, i) {
      m.min = s['m' + i + '_min'];
      m.max = s['m' + i + '_max'];

      if (m.min === null || m.min === undefined) {
        m.url = null;
        terminar();
        return;
      }

      var visMax = (m.max > m.min) ? m.max : m.min + 1;

      m.img.clip(aoi)
        .visualize({min: m.min, max: visMax, palette: m.paleta})
        .getThumbURL({region: aoi, dimensions: 400, format: 'png'}, function(url, err) {
          m.url = err ? null : url;
          terminar();
        });
    });
  });
}

function construirEnlaceReporte(prof, mapas, extra) {

  extra = extra || {};

  var datos = {
    fecha: fechaHoy(),
    productor: REPORTE.productor || '—',
    dni: REPORTE.dni || '—',
    codigo_parcela: REPORTE.codigo_parcela || '—',
    sector: REPORTE.sector || '—',
    area_ha: REPORTE.area_ha,
    perimetro_m: REPORTE.perimetro_m,
    profundidad: prof,
    rendimiento: PARAMS_FERT.rendimiento_t_ha,
    estadisticas: {encabezados: REPORTE.estadisticas.encabezados,
                   filas: REPORTE.estadisticas.filas},
    porProfundidad: REPORTE.recom.porProfundidad,
    balance: REPORTE.recom.balance,
    texto: REPORTE.recom.texto,
    suelo: REPORTE.recom.suelo,
    centroide: extra.centroide,
    mapaUbicacion: extra.mapaUbicacion,
    mapas: mapas.map(function(m) {
      return {grupo: m.grupo, titulo: m.titulo, url: m.url, min: m.min, max: m.max,
              unidades: m.unidades, paleta: m.paleta};
    })
  };

  var url = REPORTE_URL + '#' + encodeURIComponent(JSON.stringify(datos));

  reporteLink.setValue('⬇ Abrir reporte y descargar PDF');
  reporteLink.setUrl(url);
  reporteLink.style().set('shown', true);
  reporteEstado.setValue('Reporte listo (' + prof + '). Haga clic en el enlace: ' +
                         'el PDF se descarga automáticamente. Los mapas del enlace ' +
                         'son válidos por algunas horas.');
}


// ============================================================================
// 17. ACTUALIZAR CONSULTA
// ============================================================================
function actualizarConsulta() {
  if (currentAOI === null) {
    return;
  }
  updateGeometryInfo(currentAOI);
  updateStatistics(currentAOI);
  actualizarMiniMapas();
  showParameter();
}


// ============================================================================
// 18. CARGAR PARCELA
// ============================================================================
function loadParcel(feature) {

  drawingTools.stop();
  drawingTools.setShape(null);
  clearGeometry();

  currentFeature = feature;
  currentAOI = feature.geometry();

  feature.toDictionary().evaluate(function(data) {
    data = data || {};
    var txt = function(v) {
      return (v !== null && v !== undefined && String(v) !== '') ? String(v) : 'Sin información';
    };
    // El nombre del campo de código puede venir con o sin tilde (Código_Pa / Codigo_Pa)
    var codigo = null;
    Object.keys(data).forEach(function(k) {
      if (/^C.digo_Pa/i.test(k)) { codigo = data[k]; }
    });
    if (codigo === null || codigo === undefined) { codigo = data.COD_SOCIO; }

    REPORTE.productor = txt(data.Nombre_Pro);
    REPORTE.dni = txt(data.DNI);
    REPORTE.codigo_parcela = txt(codigo);
    REPORTE.sector = txt(data.Sector);

    productorLabel.setValue('Productor: ' + REPORTE.productor);
    dniLabel.setValue('DNI: ' + REPORTE.dni);
    parcelaLabel.setValue('Código de parcela: ' + REPORTE.codigo_parcela);
    sectorLabel.setValue('Sector: ' + REPORTE.sector);
  });

  updateGeometryInfo(currentAOI);

  estadoLabel.setValue('Parcela seleccionada correctamente.');
  busquedaLabel.setValue('');

  map.centerObject(currentAOI, 17);

  updateStatistics(currentAOI);
  actualizarMiniMapas();
  showParameter();
}


// ============================================================================
// PROCESAR RESULTADO DE BÚSQUEDA
// ============================================================================
function ocultarSelectorParcelas() {
  parcelaSelectTitulo.style().set('shown', false);
  parcelaSelect.style().set('shown', false);
  parcelaSelect.items().reset([]);
  resultadoBusqueda = null;
}

function cargarParcelaPorIndice(idx) {
  if (resultadoBusqueda === null || idx === null || idx === undefined) {
    return;
  }
  var f = ee.Feature(resultadoBusqueda.filter(ee.Filter.eq('system:index', idx)).first());
  estadoLabel.setValue('Cargando parcela seleccionada...');
  loadParcel(f);
}

parcelaSelect.onChange(cargarParcelaPorIndice);

function cargarResultado(result) {

  ocultarSelectorParcelas();
  productorSelect.style().set('shown', false);

  // Datos básicos (sin geometría) de hasta 50 parcelas encontradas
  // Lista simple de diccionarios (propiedades + idx), fácil de leer en el cliente
  var lista = result.limit(50).toList(50).map(function(f) {
    f = ee.Feature(f);
    return f.toDictionary().set('idx', f.get('system:index'));
  });

  ee.Dictionary({n: result.size(), lista: lista}).evaluate(function(r, error) {

    if (error) {
      estadoLabel.setValue('Error al buscar: ' + error);
      return;
    }

    var n = r.n;

    if (n === 0) {
      estadoLabel.setValue('No se encontró ninguna parcela.');
      currentAOI = null;
      currentFeature = null;
      return;
    }

    resultadoBusqueda = result;

    if (n === 1) {
      estadoLabel.setValue('Parcela encontrada. Procesando...');
      cargarParcelaPorIndice(r.lista[0].idx);
      return;
    }

    // Varias parcelas: el usuario elige
    // ¿Hay más de un productor en el resultado? (p. ej. búsqueda por nombre)
    var dnis = {};
    r.lista.forEach(function(p) { dnis[String(p.DNI)] = true; });
    var variosProductores = Object.keys(dnis).length > 1;

    var items = r.lista.map(function(p) {
      var codigo = p.COD_SOCIO;
      Object.keys(p).forEach(function(k) { if (/^C.digo_Pa/i.test(k)) { codigo = p[k]; } });
      // Solo el número de parcela (P01, P02…)
      var m = String(codigo || '').match(/P\d+$/);
      var parcela = m ? m[0] : (codigo || 'Sin código');
      return {
        label: parcela + ' · ' + (p.Sector || 'Sin sector') + ' · ' +
               Number(p.Area_ha || 0).toFixed(2) + ' ha' +
               (variosProductores ? ' · ' + (p.Nombre_Pro || '') : ''),
        value: p.idx
      };
    });

    parcelaSelect.items().reset(items);
    parcelaSelectTitulo.setValue('Seleccione la parcela (' + n + ' encontradas' +
                                 (n > 50 ? ', se muestran 50' : '') + ')');
    parcelaSelectTitulo.style().set('shown', true);
    parcelaSelect.style().set('shown', true);
    estadoLabel.setValue('Se encontraron ' + n + ' parcelas. Elija una en la lista.');
    map.centerObject(result, 14);
  });
}


// ============================================================================
// 19. BUSCAR PRODUCTOR
// ============================================================================
// ----------------------------------------------------------------------------
// Búsqueda aproximada: sin tildes ni mayúsculas, palabras en cualquier orden
// ----------------------------------------------------------------------------
var PRODUCTORES = null;   // [{nombre, dni, n, clave}] cargado al iniciar

function normalizar(t) {
  return String(t || '').toLowerCase()
    .replace(/[áàä]/g, 'a').replace(/[éèë]/g, 'e').replace(/[íìï]/g, 'i')
    .replace(/[óòö]/g, 'o').replace(/[úùü]/g, 'u').replace(/ñ/g, 'n')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

var cargandoProductores = false;
var busquedaPendiente = false;

function cargarProductores() {
  if (PRODUCTORES !== null || cargandoProductores) { return; }
  cargandoProductores = true;
  // Solo atributos (sin geometría): consulta liviana
  parcelas.select(['Nombre_Pro', 'DNI'], null, false)
    .reduceColumns(ee.Reducer.toList(2), ['Nombre_Pro', 'DNI'])
    .evaluate(function(r, error) {
      cargandoProductores = false;
      if (error || !r) {
        busquedaLabel.setValue('No se pudo cargar la lista de productores: ' + error +
                               '. Pulse "Buscar" de nuevo.');
        return;
      }
      var porDni = {};
      r.list.forEach(function(f) {
        var nombre = String(f[0] || '').trim(), dni = String(f[1] || '').trim();
        if (!nombre) { return; }
        var k = dni || nombre;
        if (!porDni[k]) { porDni[k] = {nombre: nombre, dni: dni, n: 0, clave: normalizar(nombre)}; }
        porDni[k].n += 1;
      });
      PRODUCTORES = Object.keys(porDni).map(function(k) { return porDni[k]; })
        .sort(function(a, b) { return a.clave < b.clave ? -1 : 1; });
      if (busquedaPendiente) {      // el usuario ya había buscado: ejecutar ahora
        busquedaPendiente = false;
        searchProducer();
      } else {
        busquedaLabel.setValue('');
      }
    });
}

cargarProductores();   // se carga al iniciar la app

function avisarBusqueda(msg) {
  busquedaLabel.setValue(msg);
  estadoLabel.setValue(msg);
}

function searchProducer() {

  var value = productorBox.getValue().trim();

  if (!value) {
    avisarBusqueda('Ingrese parte del nombre del productor.');
    return;
  }
  if (PRODUCTORES === null) {
    busquedaPendiente = true;
    avisarBusqueda('Cargando la lista de productores… la búsqueda se hará automáticamente.');
    cargarProductores();
    return;
  }

  var palabras = normalizar(value).split(' ');
  var encontrados = PRODUCTORES.filter(function(p) {
    return palabras.every(function(w) { return p.clave.indexOf(w) !== -1; });
  });

  productorSelect.items().reset([]);

  if (encontrados.length === 0) {
    productorSelect.style().set('shown', false);
    avisarBusqueda('No se encontró ningún productor con "' + value + '".');
    return;
  }

  if (encontrados.length === 1) {
    productorSelect.style().set('shown', false);
    seleccionarProductor(encontrados[0].dni || encontrados[0].nombre);
    return;
  }

  productorSelect.items().reset(encontrados.slice(0, 100).map(function(p) {
    return {label: p.nombre + (p.n > 1 ? '  (' + p.n + ' parcelas)' : ''),
            value: p.dni || p.nombre};
  }));
  productorSelect.style().set('shown', true);
  avisarBusqueda(encontrados.length + ' productores coinciden' +
                       (encontrados.length > 100 ? ' (se muestran 100)' : '') +
                       '. Elija uno en la lista.');
}

function seleccionarProductor(clave) {
  if (!clave) { return; }
  avisarBusqueda('Buscando parcelas del productor...');
  var filtro = /^\d+$/.test(clave) ? ee.Filter.eq('DNI', clave) : ee.Filter.eq('Nombre_Pro', clave);
  cargarResultado(parcelas.filter(filtro));
}

productorSelect.onChange(seleccionarProductor);
productorBox.onChange(searchProducer);   // Enter en el cuadro de texto


// ============================================================================
// 20. BUSCAR DNI
// ============================================================================
function searchDNI() {

  var value = dniBox.getValue().trim();

  if (!value) {
    estadoLabel.setValue('Ingrese el DNI.');
    return;
  }

  estadoLabel.setValue('Buscando DNI...');

  var dniNumero = parseInt(value, 10);
  var filtro;

  if (isNaN(dniNumero)) {
    filtro = ee.Filter.eq('DNI', value);
  } else {
    // DNI a 8 dígitos (el asset v2 guarda los ceros iniciales: 06818540)
    var dni8 = String(dniNumero);
    while (dni8.length < 8) { dni8 = '0' + dni8; }
    filtro = ee.Filter.or(
      ee.Filter.eq('DNI', value),      // tal como se escribió
      ee.Filter.eq('DNI', dni8),       // con ceros iniciales
      ee.Filter.eq('DNI', dniNumero)   // DNI como número
    );
  }

  cargarResultado(parcelas.filter(filtro));
}


// ============================================================================
// 21. PROCESAR DIBUJO
// ============================================================================
function processDrawing() {

  var layer = drawingTools.layers().get(0);

  if (layer.geometries().length() === 0) {
    return;
  }

  currentAOI = layer.getEeObject();
  currentFeature = null;

  detenerDibujo();

  productorLabel.setValue('Productor: consulta libre');
  dniLabel.setValue('DNI: —');
  REPORTE.productor = 'Consulta libre';
  REPORTE.dni = '—';
  REPORTE.codigo_parcela = '—';
  REPORTE.sector = '—';
  parcelaLabel.setValue('Código de parcela: —');
  sectorLabel.setValue('Sector: —');
  ocultarSelectorParcelas();
  estadoLabel.setValue('Geometría seleccionada.');

  actualizarConsulta();

  // El contorno se vuelve a mostrar como capa normal
  clearGeometry();
}


// ============================================================================
// 22. CAMBIO DE PROFUNDIDAD
// ============================================================================
profundidadSelect.onChange(function(value) {
  profundidadActual = value;
  datosActuales = datosProfundidad[value];
  if (currentAOI !== null) {
    actualizarConsulta();
  } else {
    showParameter();
  }
});


// ============================================================================
// 23. CAMBIO DE PARÁMETRO
// ============================================================================
parameterSelect.onChange(function() {
  showParameter();
});


// ============================================================================
// 24. EVENTOS
// ============================================================================
buscarProductorBtn.onClick(searchProducer);
buscarDniBtn.onClick(searchDNI);
reporteBtn.onClick(generarReporte);

drawingTools.onDraw(ui.util.debounce(processDrawing, 300));
drawingTools.onEdit(ui.util.debounce(processDrawing, 300));


// ============================================================================
// 25. VISUALIZACIÓN INICIAL
// ============================================================================
mostrarAreaEstudio();
showParameter();