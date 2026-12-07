// Bryce Mazloum
// MB5370 Final Project
// Analysis of Torres Strait Coral Reefs and Protected Areas
// 4/12/2026

// Import reef dataset
var reefAsset = 'projects/mb5370-module-5-514304/assets/TS_Features_NESP';
var reefFeatures = ee.FeatureCollection(reefAsset);

// Create study bounds
var studyBounds = ee.Geometry.Rectangle([141.0, -11.3, 144.4, -8.5]);

// Import WDPA dataset but limited to study bounds
var wdpaNearby = ee.FeatureCollection('WCMC/WDPA/current/polygons')
  .filterBounds(studyBounds);

// Filter for and create classes for coral and fringing reefs
var coralReefs = reefFeatures.filter(
  ee.Filter.eq('Type', 'Coral Reef'));

var fringingReefs = reefFeatures.filter(
  ee.Filter.eq('Type', 'Fringing Coral Reef'));

print('Total NESP features:', reefFeatures.size());
print('Coral Reef Features:', coralReefs.size());
print('Fringing Reef Features:', fringingReefs.size());
print('Intersecting WDPA polygons:', wdpaNearby.size());

// Paint polygon masks
var coralMask = ee.Image().byte().paint(coralReefs, 1).selfMask();
var fringingMask = ee.Image().byte().paint(fringingReefs, 1).selfMask();
var wdpaMask = ee.Image().byte().paint(wdpaNearby, 1).selfMask();

// Overlap reef polygons with wdpa polygons
var coralOverlap = coralMask.updateMask(wdpaMask);
var fringingOverlap = fringingMask.updateMask(wdpaMask);

// create display Maps
Map.centerObject(studyBounds, 8);
Map.setOptions('SATELLITE')

// Add coral and fringing reef polygons
Map.addLayer(coralReefs.style({
  color: '00B8C8', fillColor: '00B8C877', width: 1
}), {}, 'Coral Reef');
Map.addLayer(fringingReefs.style({
  color: 'F6A13B', fillColor: 'F6A13B88', width: 1
}), {}, 'Fringing Reef');

// Add overlapping polygons
Map.addLayer(coralOverlap,
  {min: 0, max: 1, palette: ['C42365']},
'Coral Reef overlap', true, 0.95);
Map.addLayer(fringingOverlap,
  {min: 0, max: 1, palette: ['FFE44D']},
'Fringing Reef overlap', true, 0.95);

// Add WDPA protected area outlines
Map.addLayer(wdpaNearby.style({
  color: 'FFFFFF', fillColor: '00000000', width: 2
}), {}, 'WDPA protected-area boundaries');

// Add legend for map
var legend = ui.Panel({
  style: {position: 'bottom-left', padding: '8px 15px'}
});

// Add legend title
legend.add(ui.Label({
  value: 'Torres Strait Reef Types',
  style: {fontWeight: 'bold', fontSize: '16px', margin: '0 0 8px 0'}
}));

// Create function to add color and label
var addLegendItem = function(color, name) {

// Create the colored square
var colorBox = ui.Label(' ', {
  backgroundColor: '#' + color,
  padding: '8px',
  margin: '0 8px 4px 0',
  border: '1px solid #666666'
});

// Create a description next to the square
var description = ui.Label(name, {
  margin: '0 0 4px 0'
});

// Align square and description
var row = ui.Panel({
  widgets: [colorBox, description],
  layout: ui.Panel.Layout.Flow('horizontal')
});

  legend.add(row);
};

// Add map categories
addLegendItem('00B8C8', 'Coral Reef');
addLegendItem('F28E2B', 'Fringing Coral Reef');
addLegendItem('C42365', 'Coral Reef overlap');
addLegendItem('FFE44D', 'Fringing Coral Reef overlap');
addLegendItem('FFFFFF', 'WDPA boundaries (white outline)');

// Display legend on map
Map.add(legend);

// Area Calculations
var pixelKm2 = ee.Image.pixelArea().divide(1000000);

// Make two bands for each reef layer
var coralArea = pixelKm2.updateMask(coralMask).unmask(0).rename('Coral Total');
var fringingArea = pixelKm2.updateMask(fringingMask).unmask(0).rename('Fringing Total');

// Make two bands for the WDPA overlap
var coralWDPA = pixelKm2.updateMask(coralMask).updateMask(wdpaMask)
  .unmask(0).rename('Coral WDPA');
var fringingWDPA = pixelKm2.updateMask(fringingMask).updateMask(wdpaMask)
  .unmask(0).rename('Fringing WDPA');

// Combine the four bands and reduce them all at once
var combinedAreas = coralArea.addBands(fringingArea)
  .addBands(coralWDPA)
  .addBands(fringingWDPA);

// Note: ESPG:3577 is an Australian equal area projection
var areaResults = combinedAreas.reduceRegion({
  reducer: ee.Reducer.sum(),
  geometry: studyBounds,
  crs: 'EPSG:3577',
  scale: 100,
  maxPixels: 1e9,
  tileScale: 4
});

print('Approximate reef areas (km2; 100 m resolution):', areaResults);

// Percent calculations
var coralPercent = ee.Number(areaResults.get('Coral WDPA'))
  .divide(ee.Number(areaResults.get('Coral Total')))
  .multiply(100);
var fringingPercent = ee.Number(areaResults.get('Fringing WDPA'))
  .divide(ee.Number(areaResults.get('Fringing Total')))
  .multiply(100);

print('Coral Reef Area Within WDPA (%)', coralPercent);
print('Fringing Reef Area Within WDPA (%)', fringingPercent);
