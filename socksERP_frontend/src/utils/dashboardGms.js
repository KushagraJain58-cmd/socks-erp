export const parseLocation = (locationStr) => {
  if (!locationStr) return null;
  try {
    const cleaned = locationStr
      .replace(/[{}]/g, "")
      .replace(/lat\s*:/i, '"lat":')
      .replace(/long\s*:/i, '"lng":');
    return JSON.parse(`{${cleaned}}`);
  } catch {
    return null;
  }
};

export const getPriorityColor = (priority = "") => {
  switch (priority.toLowerCase()) {
    case "high": return "bg-red-100 text-red-800";
    case "medium": return "bg-yellow-100 text-yellow-800";
    case "low": return "bg-green-100 text-green-800";
    default: return "bg-gray-100 text-gray-800";
  }
};

export const getPriorityIcon = (priority = "") => {
  switch (priority.toLowerCase()) {
    case "high": return "http://maps.google.com/mapfiles/ms/icons/red-dot.png";
    case "medium": return "http://maps.google.com/mapfiles/ms/icons/yellow-dot.png";
    case "low": return "http://maps.google.com/mapfiles/ms/icons/green-dot.png";
    default: return "http://maps.google.com/mapfiles/ms/icons/blue-dot.png";
  }
};

export const getClusterIcon = (count, size = 40, color = "#004877") => {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <circle cx="${size/2}" cy="${size/2}" r="${size/2 - 2}" fill="${color}" stroke="white" stroke-width="3"/>
      <text x="50%" y="55%" text-anchor="middle" fill="white" font-size="14" font-family="Arial" dy=".3em">${count}</text>
    </svg>`;
  return {
    url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg),
    scaledSize: new window.google.maps.Size(size, size),
    anchor: new window.google.maps.Point(size/2, size/2),
  };
};

export const getVillageMarkerIcon = (fillColor = "#004877") => {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="30" height="50" viewBox="0 0 30 50">
      <circle cx="15" cy="15" r="10" fill="${fillColor}" />
      <rect x="13" y="25" width="4" height="20" fill="${fillColor}" />
    </svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new window.google.maps.Size(30, 50),
    anchor: new window.google.maps.Point(15, 50),
  };
};
