/* Rhea Atlas — curated Rhea places and inline icon set. All coordinates are approximate. */
(function () {
  var S = 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"';
  window.RHEA_ICONS = {
    rover: '<svg viewBox="0 0 24 24" ' + S + '><rect x="5" y="9.2" width="11" height="5.6" rx="1.5"/><path d="M10.4 9.2V5.8h3.4"/><circle cx="14.6" cy="5.8" r="1.1"/><path d="M16 12.2h3.2M7.2 15v1.5M11.2 15v1.5M15.2 15v1.5"/><circle cx="6.4" cy="18.2" r="2"/><circle cx="11.4" cy="18.2" r="2"/><circle cx="16.4" cy="18.2" r="2"/></svg>',
    lander: '<svg viewBox="0 0 24 24" ' + S + '><path d="M12 3v5.5"/><circle cx="12" cy="3.2" r="1.1"/><path d="M8.5 9.2h7l2 5-5.5 4.2-5.5-4.2 2-5Z"/><path d="M6.5 14.2 4 20.2M17.5 14.2 20 20.2M12 18.4v2.4"/></svg>',
    volcano: '<svg viewBox="0 0 24 24" ' + S + '><path d="m2.8 19.5 6-11.2h6.4l6 11.2H2.8Z"/><path d="M8.8 8.3c0-2 1.4-3.3 3.2-3.3s3.2 1.3 3.2 3.3"/><path d="M12 2v1.6M8.2 5.3 6.9 4.1M15.8 5.3l1.3-1.2"/><path d="m8.2 19.5 2.2-4.7h3.2l2.2 4.7"/></svg>',
    canyon: '<svg viewBox="0 0 24 24" ' + S + '><path d="M2.5 18h19M4.8 18v-6.6l3-2.1 2.7 2.5 2.6-3.4 3.2 3.2 3-1.7V18"/><path d="M8 18v-3.3M12.6 18v-4.4M17 18v-3.4"/></svg>',
    crater: '<svg viewBox="0 0 24 24" ' + S + '><circle cx="12" cy="12" r="8.4"/><ellipse cx="12" cy="12" rx="4.8" ry="3.5"/><path d="M5.2 7.1c2 1.2 4 1.8 6.2 1.8M15.2 16.1c1.5-.1 2.9-.6 4-1.3"/></svg>',
    basin: '<svg viewBox="0 0 24 24" ' + S + '><circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2.2"/></svg>',
    polar: '<svg viewBox="0 0 24 24" ' + S + '><path d="M12 2.5v19M4 7.2l16 9.6M20 7.2 4 16.8"/><path d="m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2M4.6 10.2l3.1-.5-.6-3.1M19.4 13.8l-3.1.5.6 3.1M19.4 10.2l-3.1-.5.6-3.1M4.6 13.8l3.1.5-.6 3.1"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>'
  };

  window.RHEA_PLACES = [
  {
    "id": "cassini_rhea",
    "name": "Cassini Rhea Flybys",
    "sub": "Targeted encounters · 2005–2013",
    "cat": "mission",
    "type": "lander",
    "tag": "Cassini flybys · 2005–2013",
    "lat": -17.5,
    "lng": -107.5,
    "zoom": 5.5,
    "labelSide": "left",
    "desc": "Cassini swept past Rhea on five targeted flybys between 2005 and 2013, mapping its cratered surface and wispy terrain. The closest pass, in March 2010, skimmed about 100 km above the icy moon and sampled its tenuous exosphere.",
    "facts": [
      {
        "k": "Coordinates",
        "v": "17.50°S · 107.50°W"
      },
      {
        "k": "Flybys",
        "v": "5 targeted"
      },
      {
        "k": "Closest",
        "v": "~100 km · 2010"
      }
    ],
    "keywords": "cassini rhea flybys 2005 2013 flyby 2010 exosphere"
  },
  {
    "id": "inktomi",
    "name": "Inktomi",
    "sub": "Leading hemisphere · Ray crater",
    "cat": "landmark",
    "type": "crater",
    "tag": "Bright ray crater",
    "lat": -14.1,
    "lng": -112.1,
    "zoom": 5.9,
    "labelSide": "right",
    "desc": "Inktomi is a 47 km crater with a brilliant ray system that splashes across Rhea's dark, cratered surface. Its fresh ice-rich ejecta makes it one of the youngest and most visible landmarks on the moon.",
    "facts": [
      {
        "k": "Coordinates",
        "v": "14.10°S · 112.10°W"
      },
      {
        "k": "Diameter",
        "v": "47 km"
      },
      {
        "k": "Ejecta",
        "v": "Bright ice rays"
      }
    ],
    "keywords": "inktomi crater rays bright young ice rhea"
  },
  {
    "id": "tirawa",
    "name": "Tirawa",
    "sub": "Northern hemisphere · Ancient basin",
    "cat": "landmark",
    "type": "basin",
    "tag": "Ancient impact basin",
    "lat": 34.2,
    "lng": -151.7,
    "zoom": 5.35,
    "labelSide": "left",
    "desc": "Tirawa is a large ancient impact basin in Rhea's northern hemisphere, roughly 360 km across. Its rim is softened by later impacts, and its floor is cut by fractures associated with Rhea's early tectonic history.",
    "facts": [
      {
        "k": "Coordinates",
        "v": "34.20°N · 151.70°W"
      },
      {
        "k": "Diameter",
        "v": "~360 km"
      },
      {
        "k": "Region",
        "v": "Northern hemisphere"
      }
    ],
    "keywords": "tirawa basin crater ancient rhea northern"
  },
  {
    "id": "mamaldi",
    "name": "Mamaldi",
    "sub": "Trailing hemisphere · Giant basin",
    "cat": "landmark",
    "type": "basin",
    "tag": "Large ancient basin",
    "lat": 14.0,
    "lng": 176.0,
    "zoom": 5.3,
    "labelSide": "left",
    "desc": "Mamaldi is a 480 km impact structure on Rhea's trailing hemisphere, one of the largest craters on the moon. Its degraded rim and overlapping smaller craters show that it formed early in Rhea's history.",
    "facts": [
      {
        "k": "Coordinates",
        "v": "14.00°N · 176.00°E"
      },
      {
        "k": "Diameter",
        "v": "480 km"
      },
      {
        "k": "Age",
        "v": "Ancient"
      }
    ],
    "keywords": "mamaldi basin crater large ancient rhea trailing hemisphere"
  },
  {
    "id": "wispy",
    "name": "Wispy Terrain",
    "sub": "Equatorial region · Tectonic fractures",
    "cat": "landmark",
    "type": "canyon",
    "tag": "Young tectonic fractures",
    "lat": -1.8,
    "lng": -128.8,
    "zoom": 5.4,
    "labelSide": "right",
    "desc": "Rhea's 'wispy terrain' consists of bright fractures and cliffs that cross older dark terrain. Cassini images showed that the wisps are fresh ice exposed along tectonic scarps, not surface frost.",
    "facts": [
      {
        "k": "Coordinates",
        "v": "1.80°S · 128.80°W"
      },
      {
        "k": "Feature",
        "v": "Kirinyaga Linea"
      },
      {
        "k": "Terrain",
        "v": "Bright ice scarps"
      }
    ],
    "keywords": "wispy terrain kirinyaga linea fractures scarps rhea ice"
  },
  {
    "id": "puchou",
    "name": "Puchou Catenae",
    "sub": "Northern leading hemisphere · Crater chain",
    "cat": "landmark",
    "type": "canyon",
    "tag": "Crater chain",
    "lat": 32.0,
    "lng": -87.0,
    "zoom": 5.3,
    "labelSide": "right",
    "desc": "Puchou Catenae is a 620 km chain of craters stretching across Rhea's northern leading hemisphere. The linear chain likely formed when a disrupted impactor or a spray of ejecta struck in sequence.",
    "facts": [
      {
        "k": "Coordinates",
        "v": "32.00°N · 87.00°W"
      },
      {
        "k": "Extent",
        "v": "620 km"
      },
      {
        "k": "Type",
        "v": "Catena"
      }
    ],
    "keywords": "puchou catenae crater chain rhea northern"
  },
  {
    "id": "galunlati",
    "name": "Galunlati Chasmata",
    "sub": "Equatorial region · Trough system",
    "cat": "landmark",
    "type": "canyon",
    "tag": "Equatorial chasmata",
    "lat": 38.0,
    "lng": 70.0,
    "zoom": 5.15,
    "labelSide": "right",
    "desc": "Galunlati Chasmata is a 740 km-wide system of troughs and scarps near the equator, part of the tectonic deformation that also produced Rhea's wispy terrain. It cuts through heavily cratered crust.",
    "facts": [
      {
        "k": "Coordinates",
        "v": "38.00°N · 70.00°E"
      },
      {
        "k": "Extent",
        "v": "740 km"
      },
      {
        "k": "Type",
        "v": "Chasmata"
      }
    ],
    "keywords": "galunlati chasmata troughs scarps rhea equatorial"
  },
  {
    "id": "yamsi",
    "name": "Yamsi Chasmata",
    "sub": "Southern hemisphere · Fracture belt",
    "cat": "landmark",
    "type": "canyon",
    "tag": "Southern fractures",
    "lat": -28.0,
    "lng": 79.5,
    "zoom": 5.25,
    "labelSide": "right",
    "desc": "Yamsi Chasmata is a 380 km belt of fractures in Rhea's southern hemisphere. Its troughs cross-cut ancient craters, showing that Rhea's ice shell was once tectonically active.",
    "facts": [
      {
        "k": "Coordinates",
        "v": "28.00°S · 79.50°E"
      },
      {
        "k": "Extent",
        "v": "380 km"
      },
      {
        "k": "Type",
        "v": "Chasmata"
      }
    ],
    "keywords": "yamsi chasmata fractures southern rhea"
  },
  {
    "id": "onokoro",
    "name": "Onokoro Catenae",
    "sub": "Southern hemisphere · Crater chain",
    "cat": "landmark",
    "type": "canyon",
    "tag": "Southern crater chain",
    "lat": -44.7,
    "lng": 31.5,
    "zoom": 5.25,
    "labelSide": "left",
    "desc": "Onokoro Catenae is a 240 km-long chain of impact craters in the southern hemisphere. Like other Rhean catenae, it records a shower of secondary or tidally disrupted impactors.",
    "facts": [
      {
        "k": "Coordinates",
        "v": "44.70°S · 31.50°E"
      },
      {
        "k": "Length",
        "v": "240 km"
      },
      {
        "k": "Type",
        "v": "Catena"
      }
    ],
    "keywords": "onokoro catenae crater chain southern rhea"
  },
  {
    "id": "nzame",
    "name": "Nzame",
    "sub": "Leading hemisphere · Complex crater",
    "cat": "landmark",
    "type": "crater",
    "tag": "Fresh complex crater",
    "lat": 9.0,
    "lng": -24.900000000000006,
    "zoom": 5.4,
    "labelSide": "right",
    "desc": "Nzame is a 119 km crater on Rhea's leading hemisphere with a prominent central peak and terraced walls. Its relatively fresh rim stands out against the older, saturated cratered plains.",
    "facts": [
      {
        "k": "Coordinates",
        "v": "9.00°N · 24.90°W"
      },
      {
        "k": "Diameter",
        "v": "119 km"
      },
      {
        "k": "Structure",
        "v": "Central peak"
      }
    ],
    "keywords": "nzame crater complex central peak rhea"
  },
  {
    "id": "wakonda",
    "name": "Wakonda",
    "sub": "Northern leading hemisphere · Crater",
    "cat": "landmark",
    "type": "crater",
    "tag": "Northern crater",
    "lat": 48.6,
    "lng": 90.30000000000001,
    "zoom": 5.25,
    "labelSide": "right",
    "desc": "Wakonda is a 123 km crater in the northern leading hemisphere, named after a Lakota creator spirit. Its floor and rim are cut by fractures linked to Rhea's global tectonic episode.",
    "facts": [
      {
        "k": "Coordinates",
        "v": "48.60°N · 90.30°E"
      },
      {
        "k": "Diameter",
        "v": "123 km"
      },
      {
        "k": "Region",
        "v": "Northern leading hemisphere"
      }
    ],
    "keywords": "wakonda crater northern rhea"
  },
  {
    "id": "avaiki",
    "name": "Avaiki Chasmata",
    "sub": "Northern trailing hemisphere · Trough system",
    "cat": "landmark",
    "type": "canyon",
    "tag": "Northern chasmata",
    "lat": 25.0,
    "lng": 81.0,
    "zoom": 5.3,
    "labelSide": "left",
    "desc": "Avaiki Chasmata is a 580 km-wide network of troughs in the northern trailing hemisphere. Along with Galunlati and Yamsi, it forms part of the tectonic belt that fractured Rhea's icy crust.",
    "facts": [
      {
        "k": "Coordinates",
        "v": "25.00°N · 81.00°E"
      },
      {
        "k": "Extent",
        "v": "580 km"
      },
      {
        "k": "Type",
        "v": "Chasmata"
      }
    ],
    "keywords": "avaiki chasmata troughs northern rhea"
  }
];
})();
