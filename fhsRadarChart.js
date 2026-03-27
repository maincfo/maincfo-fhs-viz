/**
 * FHS Radar Chart - Looker Studio Community Visualization
 * Financial Health Score radar/spider chart for MainCFO dashboards
 * 
 * Renders a 12-category radar chart with color-coded score dots
 * Green (≥75), Amber (45-74), Red (<45)
 */

const dscc = window.dscc;

// Define expected category order for consistent radar layout
const CATEGORY_ORDER = [
  'Profitability',
  'Cash Generation', 
  'Liquidity',
  'Solvency',
  'Efficiency',
  'Revenue Quality',
  'Cost Management',
  'Return Quality',
  'Financial Stability',
  'Tax Planning',
  'Corporate Strategy',
  'Corporate Governance'
];

/**
 * Sort data to match expected category order
 */
function sortByCategory(data, categoryField) {
  return data.sort((a, b) => {
    const aCategory = a[categoryField][0];
    const bCategory = b[categoryField][0];
    const aIndex = CATEGORY_ORDER.indexOf(aCategory);
    const bIndex = CATEGORY_ORDER.indexOf(bCategory);
    
    // If not found in order, put at end
    if (aIndex === -1 && bIndex === -1) return 0;
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    
    return aIndex - bIndex;
  });
}

/**
 * Get color based on score thresholds
 */
function getScoreColor(score, greenThreshold, amberThreshold, colors) {
  if (score >= greenThreshold) return colors.green;
  if (score >= amberThreshold) return colors.amber;
  return colors.red;
}

/**
 * Convert polar coordinates to cartesian
 */
function polarToCartesian(centerX, centerY, radius, angleInDegrees) {
  const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
  return {
    x: centerX + (radius * Math.cos(angleInRadians)),
    y: centerY + (radius * Math.sin(angleInRadians))
  };
}

/**
 * Main draw function called by Looker Studio
 */
function drawViz(data) {
  const container = document.getElementById('container');
  if (!container) {
    console.error('FHS Radar: Container element not found');
    return;
  }
  
  // Clear previous content
  container.innerHTML = '';
  
  // Get dimensions
  const width = dscc.getWidth();
  const height = dscc.getHeight();
  const centerX = width / 2;
  const centerY = height / 2;
  const maxRadius = Math.min(width, height) / 2 - 60; // Leave room for labels
  
  // Get style configuration
  const style = data.style;
  const brandColor = style.brandColor?.value?.color || '#2563EB';
  const fillOpacity = parseFloat(style.fillOpacity?.value || '0.25');
  const showLabels = style.showLabels?.value !== false;
  const showScoreValues = style.showScoreValues?.value !== false;
  const showGridLines = style.showGridLines?.value !== false;
  
  // Threshold configuration
  const greenThreshold = parseInt(style.greenThreshold?.value || '75', 10);
  const amberThreshold = parseInt(style.amberThreshold?.value || '45', 10);
  const colors = {
    green: style.greenColor?.value?.color || '#22C55E',
    amber: style.amberColor?.value?.color || '#F59E0B',
    red: style.redColor?.value?.color || '#EF4444'
  };
  
  // Get data fields
  const dataRows = data.tables.DEFAULT;
  if (!dataRows || dataRows.length === 0) {
    container.innerHTML = '<div class="fhs-no-data">No data available</div>';
    return;
  }
  
  // Sort data by category order
  const sortedData = sortByCategory([...dataRows], 'categoryDimension');
  const numCategories = sortedData.length;
  const angleStep = 360 / numCategories;
  
  // Create SVG
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.classList.add('fhs-radar-svg');
  
  // Draw grid circles
  if (showGridLines) {
    const gridLevels = [25, 50, 75, 100];
    gridLevels.forEach(level => {
      const gridRadius = (level / 100) * maxRadius;
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', centerX);
      circle.setAttribute('cy', centerY);
      circle.setAttribute('r', gridRadius);
      circle.classList.add('fhs-grid-circle');
      svg.appendChild(circle);
      
      // Add grid level label
      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', centerX + 4);
      label.setAttribute('y', centerY - gridRadius + 12);
      label.classList.add('fhs-grid-label');
      label.textContent = level;
      svg.appendChild(label);
    });
  }
  
  // Draw axis lines
  sortedData.forEach((row, i) => {
    const angle = i * angleStep;
    const endPoint = polarToCartesian(centerX, centerY, maxRadius, angle);
    
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', centerX);
    line.setAttribute('y1', centerY);
    line.setAttribute('x2', endPoint.x);
    line.setAttribute('y2', endPoint.y);
    line.classList.add('fhs-axis-line');
    svg.appendChild(line);
  });
  
  // Build polygon path for the data area
  let polygonPoints = [];
  sortedData.forEach((row, i) => {
    const score = row.scoreMetric[0];
    const clampedScore = Math.max(0, Math.min(100, score));
    const radius = (clampedScore / 100) * maxRadius;
    const angle = i * angleStep;
    const point = polarToCartesian(centerX, centerY, radius, angle);
    polygonPoints.push(`${point.x},${point.y}`);
  });
  
  // Draw filled polygon
  const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
  polygon.setAttribute('points', polygonPoints.join(' '));
  polygon.setAttribute('fill', brandColor);
  polygon.setAttribute('fill-opacity', fillOpacity);
  polygon.setAttribute('stroke', brandColor);
  polygon.setAttribute('stroke-width', '2');
  polygon.classList.add('fhs-data-polygon');
  svg.appendChild(polygon);
  
  // Draw data points and labels
  sortedData.forEach((row, i) => {
    const category = row.categoryDimension[0];
    const score = row.scoreMetric[0];
    const clampedScore = Math.max(0, Math.min(100, score));
    const radius = (clampedScore / 100) * maxRadius;
    const angle = i * angleStep;
    
    // Data point position
    const dataPoint = polarToCartesian(centerX, centerY, radius, angle);
    
    // Draw colored dot based on threshold
    const dotColor = getScoreColor(clampedScore, greenThreshold, amberThreshold, colors);
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', dataPoint.x);
    dot.setAttribute('cy', dataPoint.y);
    dot.setAttribute('r', 6);
    dot.setAttribute('fill', dotColor);
    dot.setAttribute('stroke', '#fff');
    dot.setAttribute('stroke-width', '2');
    dot.classList.add('fhs-data-dot');
    svg.appendChild(dot);
    
    // Category label position (outside the chart)
    const labelRadius = maxRadius + 20;
    const labelPoint = polarToCartesian(centerX, centerY, labelRadius, angle);
    
    if (showLabels) {
      const labelGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      
      // Category name
      const categoryText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      categoryText.setAttribute('x', labelPoint.x);
      categoryText.setAttribute('y', labelPoint.y);
      categoryText.classList.add('fhs-category-label');
      
      // Adjust text anchor based on position
      if (angle > 180) {
        categoryText.setAttribute('text-anchor', 'end');
      } else if (angle < 180 && angle > 0) {
        categoryText.setAttribute('text-anchor', 'start');
      } else {
        categoryText.setAttribute('text-anchor', 'middle');
      }
      
      // Adjust vertical alignment
      if (angle > 90 && angle < 270) {
        categoryText.setAttribute('dy', '0.35em');
      } else if (angle === 0 || angle === 360) {
        categoryText.setAttribute('dy', '-0.5em');
      } else if (angle === 180) {
        categoryText.setAttribute('dy', '1em');
      } else {
        categoryText.setAttribute('dy', '0.35em');
      }
      
      categoryText.textContent = category;
      labelGroup.appendChild(categoryText);
      
      // Score value
      if (showScoreValues) {
        const scoreText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        scoreText.setAttribute('x', labelPoint.x);
        scoreText.setAttribute('y', labelPoint.y);
        scoreText.classList.add('fhs-score-label');
        scoreText.setAttribute('fill', dotColor);
        scoreText.setAttribute('text-anchor', categoryText.getAttribute('text-anchor'));
        
        // Position score below category
        const dyVal = parseFloat(categoryText.getAttribute('dy') || '0');
        scoreText.setAttribute('dy', (dyVal + 1.2) + 'em');
        
        scoreText.textContent = Math.round(clampedScore);
        labelGroup.appendChild(scoreText);
      }
      
      svg.appendChild(labelGroup);
    }
  });
  
  container.appendChild(svg);
}

/**
 * Handle errors
 */
function handleError(error) {
  const container = document.getElementById('container');
  if (container) {
    container.innerHTML = `<div class="fhs-error">Error: ${error.message || 'Unknown error'}</div>`;
  }
  console.error('FHS Radar Chart Error:', error);
}

// Subscribe to Looker Studio data updates
dscc.subscribeToData(drawViz, { transform: dscc.objectTransform });
