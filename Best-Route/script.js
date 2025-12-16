// دوال عامة
function toggleNovigat() {
  document.getElementById("novigat").classList.toggle("active");
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2500);
}

function showLoader(show) {
  document.getElementById("loader").style.display = show ? "flex" : "none";
}

// دالة الأيقونات (تم نقلها هنا)
function getDirectionIcon(directionText) {
    if (directionText.includes("ابدأ")) return "fa-solid fa-flag-checkered";
    if (directionText.includes("نهاية")) return "fa-solid fa-flag";
    if (directionText.includes("يسار") && directionText.includes("شديد")) return "fa-solid fa-turn-up";
    if (directionText.includes("يمين") && directionText.includes("شديد")) return "fa-solid fa-turn-up fa-rotate-90";
    if (directionText.includes("يسار")) return "fa-solid fa-turn-down";
    if (directionText.includes("يمين")) return "fa-solid fa-turn-down fa-rotate-90";
    if (directionText.includes("تابع")) return "fa-solid fa-location-arrow";
    if (directionText.includes("استدر")) return "fa-solid fa-arrows-turn-to-dots";
    return "fa-solid fa-circle";
}

// دالة الطقس الوهمية (كما هي)
function fetchWeather(centerPoint) {
    const weatherElement = document.getElementById('weatherInfo');
    weatherElement.title = "جاري تحميل الطقس...";

    setTimeout(() => {
        const temp = (Math.random() * 10 + 20).toFixed(1);
        const condition = Math.random() > 0.5 ? "مشمس" : "غائم جزئيًا";
        const icon = condition === "مشمس" ? "☀️" : "☁️";

        weatherElement.textContent = `${icon} ${temp}°C`;
        weatherElement.title = `الطقس: ${condition}, ${temp}°C`;
    }, 1500);
}


require([
  "esri/Map",
  "esri/views/MapView",
  "esri/widgets/Search",
  "esri/tasks/Locator",
  "esri/layers/FeatureLayer",
  "dojo/i18n!esri/nls/common",
  "esri/tasks/RouteTask",
  "esri/tasks/support/RouteParameters",
  "esri/tasks/support/FeatureSet",
  "esri/Graphic",
  "esri/widgets/ScaleBar",
  "esri/widgets/Compass",
  "esri/layers/WebTileLayer"
], function (
  Map,
  MapView,
  Search,
  Locator,
  FeatureLayer,
  i18n,
  RouteTask,
  RouteParameters,
  FeatureSet,
  Graphic,
  ScaleBar,
  Compass,
  WebTileLayer
) {
  
  // 1. تغيير نوع الخريطة
  var map = new Map({ basemap: "streets-navigation-vector" });
  document.getElementById('basemapToggle').addEventListener('change', (event) => {
      map.basemap = event.target.value;
  });

  var view = new MapView({
    container: "viewDiv",
    map,
    center: [31.2357, 30.0444],
    zoom: 11,
  });

  // 6. إضافة البوصلة والمقياس
  view.ui.add(new ScaleBar({ view: view, unit: "metric" }), "bottom");
  view.ui.add(new Compass({ view: view }), "top-left");
  
  // 4. طبقة المرور
  const trafficLayer = new WebTileLayer({
      urlTemplate: "https://services.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{level}/{row}/{col}",
      id: "traffic"
  });
  document.getElementById('trafficToggle').addEventListener('click', () => {
      const existingTraffic = map.findLayerById("traffic");
      if (existingTraffic) {
          map.remove(existingTraffic);
          showToast("🚦 تم إخفاء المرور");
      } else {
          map.add(trafficLayer);
          showToast("🚦 تم عرض المرور");
      }
  });


  var miniMap = new MapView({
    container: "miniMap",
    map,
    center: view.center,
    zoom: view.zoom - 2,
    constraints: { rotationEnabled: false, minZoom: 2, maxZoom: 15 },
    ui: { components: [] },
  });
  view.watch(["center", "zoom"], () => {
    miniMap.center = view.center;
    miniMap.zoom = view.zoom - 2;
    fetchWeather(view.center); 
  });

  var routeTask = new RouteTask({
    url: "https://route.arcgis.com/arcgis/rest/services/World/Route/NAServer/Route_World",
  });
  
  // ***** التغيير الجوهري هنا: استخدام مصفوفة للتوقفات *****
  let stops = []; // مصفوفة لتخزين جميع نقاط التوقف (البداية، التوقفات، النهاية)
  let nextStopIndex = 0; // مؤشر لتحديد النقطة التالية للإضافة
  let isAddingStop = false; // flag لإضافة نقطة توقف بعد النقطة الثانية
    
  const directionsContainer = document.getElementById("directions");
  const downloadBtn = document.getElementById("downloadBtn");
  const stopsContainer = document.getElementById("stopsContainer");

  // إضافة زر "إضافة توقف"
  document.getElementById('addStopBtn').addEventListener('click', () => {
      if (stops.length < 2) {
          showToast("❌ يجب تحديد نقطتي البداية والنهاية أولاً.");
          return;
      }
      isAddingStop = true;
      showToast("اضغط على الخريطة لتحديد نقطة توقف.");
      document.getElementById("info").innerHTML = "📍 اضغط لتحديد نقطة التوقف.";
  });

  // *******************************************************


  var searchWidget = new Search({
    view,
    allPlaceholder: "Location",
    suggestionsEnabled: true,
    sources: [
      {
        locator: new Locator({
          url: "//geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer",
        }),
        singleLineFieldName: "SingleLine",
        outFields: ["Addr_type"],
        name: "World Geocode",
        placeholder: i18n.placeholder,
      },
      {
        featureLayer: new FeatureLayer({
          url: "https://services.arcgis.com/V6ZHFr6zdgNZuVG0/ArcGIS/rest/services/Alternative_Fuel_Stations/FeatureServer/0",
          popupTemplate: { title: "Alternative Fuel Stations" },
        }),
        searchFields: ["Station_Name"],
        suggestionTemplate: "{Station_Name}",
        outFields: ["*"],
        name: "Alternative Fuel Stations",
        zoomScale: 500000,
        resultSymbol: {
          type: "simple-marker",
          color: [51, 51, 204, 0.9],
          style: "solid",
          outline: { color: "white", width: 1 },
        },
      },
    ],
  });
  view.ui.add(searchWidget, { position: "manual" });
  
  // دالة مسح العناصر على الخريطة
  function resetMapElements() {
    view.graphics.removeAll();
    stops = [];
    nextStopIndex = 0;
    directionsText = "";
    directionsContainer.innerHTML = "<p style='padding: 15px; text-align: center; color: #666;'>ابدأ بتحديد نقطتي البداية والنهاية.</p>";
    document.getElementById("info").innerHTML = "";
    updateStopsUI();
  }
  
  // تحديث واجهة نقاط التوقف
  function updateStopsUI() {
      const stopsHtml = stops.map((stop, index) => {
          let label = '';
          let color = '';
          if (index === 0) {
              label = '🚩 البداية';
              color = 'blue';
          } else if (index === stops.length - 1) {
              label = '🏁 النهاية';
              color = 'red';
          } else {
              label = `📍 توقف ${index}`;
              color = 'orange';
          }
          return `<div class="stop-item" style="border-right-color: ${color};">
                      ${label} (Lon: ${stop.geometry.longitude.toFixed(3)}, Lat: ${stop.geometry.latitude.toFixed(3)})
                  </div>`;
      }).join('');
      
      const defaultButton = '<button id="addStopBtn" title="أضف نقطة توقف جديدة">➕ إضافة توقف</button>';
      const message = `<p class="stop-msg">إجمالي التوقفات: ${stops.length}</p>`;

      document.getElementById("stopsContainer").innerHTML = defaultButton + message + stopsHtml;
      
      // يجب إعادة ربط الزر لأنه تم إعادة بناء الـ HTML
      document.getElementById('addStopBtn').addEventListener('click', () => {
          isAddingStop = true;
          showToast("اضغط على الخريطة لتحديد نقطة توقف.");
          document.getElementById("info").innerHTML = "📍 اضغط لتحديد نقطة التوقف.";
      });
  }

  
  // دالة حساب المسار (معدلة لدعم التوقفات المتعددة)
  function calculateRoute() {
      if (stops.length < 2) return;
      
      document.getElementById("info").innerHTML = "🚗 جاري حساب الطريق...";
      showLoader(true);
      showToast("🚗 جاري حساب الطريق...");
      
      var routeParams = new RouteParameters({
        stops: new FeatureSet({ features: stops }), // تمرير مصفوفة التوقفات بالكامل
        returnDirections: true,
        directionsLanguage: "ar",
        directionsLengthUnits: "kilometers",
        outSpatialReference: view.spatialReference,
        
        // يمكن إضافة impedanceAttribute هنا (WalkTime/TravelTime) إذا كنت بحاجة إليه
      });

      routeTask
        .solve(routeParams)
        .then(function (data) {
          directionsContainer.innerHTML = "";
          directionsText = "";
          view.graphics.removeAll(); 
          
          // إعادة رسم النقاط بالترتيب الصحيح والألوان
          stops.forEach((stop, index) => {
              let color = index === 0 ? "blue" : (index === stops.length - 1 ? "red" : "orange");
              let size = index === 0 || index === stops.length - 1 ? "12px" : "10px";
              stop.symbol = { type: "simple-marker", color: color, size: size };
              view.graphics.add(stop);
          });
          
          // رسم المسار
          data.routeResults.forEach(function (result) {
            
            result.route.symbol = {
              type: "simple-line",
              color: [0, 0, 255, 0.6],
              width: 4,
            };
            view.graphics.add(result.route);
            
            const routeAttributes = result.route.attributes || {}; 
            const totalKm = routeAttributes.Total_Kilometers;
            const totalTime = routeAttributes.Total_TravelTime;
            
            const km = totalKm !== undefined ? totalKm.toFixed(2) : 'N/A';
            const time = totalTime !== undefined ? totalTime.toFixed(1) : 'N/A';
            
            document.getElementById(
              "info"
            ).innerHTML = `🚘 المسافة: ${km} كم | ⏱️ الوقت التقريبي: ${time} دقيقة`;
            showToast("✅ تم حساب الطريق بنجاح!");
            
            const steps = result.directions.features;
            
            if (steps && steps.length > 0) {
                let stepsHtml = "<ul>"; 
                steps.forEach(function (step, i) {
                  const dirText = step.attributes.text;
                  const length = step.attributes.length;
                  const duration = step.attributes.duration;
                  
                  const iconClass = getDirectionIcon(dirText); // أيقونة الخطوة
                  
                  const lengthFormatted = length !== undefined ? length.toFixed(2) : 'N/A';
                  const durationFormatted = duration !== undefined ? duration.toFixed(1) : 'N/A';
                  
                  const line = `<i class="${iconClass}"></i>${dirText} (${lengthFormatted} كم - ${durationFormatted} دقيقة)`;
                  
                  stepsHtml += `<li title="${dirText}" data-index="${i}">${line}</li>`;
                  directionsText += `${dirText} (${lengthFormatted} كم - ${durationFormatted} دقيقة)\n`;
                });
                stepsHtml += "</ul>";
                directionsContainer.innerHTML = stepsHtml; 
                
                // ربط الأحداث بالقائمة
                directionsContainer.querySelectorAll("li").forEach((li) => {
                  li.addEventListener("mouseenter", () =>
                    li.classList.add("active-step")
                  );
                  li.addEventListener("mouseleave", () =>
                    li.classList.remove("active-step")
                  );
                  li.addEventListener("click", () => {
                    const stepIndex = parseInt(li.dataset.index);
                    const stepGeometry = steps[stepIndex].geometry;
  
                    view.goTo({
                      target: stepGeometry,
                      zoom: view.zoom + 2,
                    });
                  });
                });
            } else {
                directionsContainer.innerHTML = "<p style='padding: 15px; color: #333; font-weight: 600;'>⚠️ لم يتم العثور على خطوات تفصيلية لهذا المسار.</p>";
                showToast("⚠️ لم يتم العثور على خطوات تفصيلية للمسار.");
            }
          });
          showLoader(false);
        })
        .catch((error) => {
          console.error("Route calculation failed:", error); 
          showLoader(false);
          showToast("❌ فشل حساب الطريق. حاول مرة أخرى.");
          directionsContainer.innerHTML = "<p style='padding: 15px; color: #CC0000; font-weight: 600;'>❌ فشل حساب الطريق. راجع الـ Console لمعرفة التفاصيل.</p>";
        });
  } 

  // ****** منطق النقر على الخريطة الجديد ******
  view.on("click", function (event) {
    document.getElementById("startMsg").style.display = "none";
    
    view.hitTest(event).then(function () {
        // إذا لم يتم تحديد نقطتي البداية والنهاية بعد
        if (stops.length < 2) {
            
            let symbolColor = stops.length === 0 ? "blue" : "red";
            let pointLabel = stops.length === 0 ? "البداية" : "الوجهة النهائية";
            
            let newPoint = new Graphic({
                geometry: event.mapPoint,
                symbol: { type: "simple-marker", color: symbolColor, size: "12px" },
            });

            if (stops.length === 0) {
                stops.push(newPoint);
            } else if (stops.length === 1) {
                // استبدال النقطة الثانية مؤقتاً بالجديدة
                stops.splice(1, 1, newPoint); 
                calculateRoute(); // حساب المسار بعد تحديد نقطتين
            }
            
            view.graphics.add(newPoint);
            document.getElementById("info").innerHTML = `📍 تم اختيار نقطة ${pointLabel}.`;
            updateStopsUI();

        } else if (isAddingStop) {
            // إضافة نقطة توقف وسيطة
            let newStop = new Graphic({
                geometry: event.mapPoint,
                symbol: { type: "simple-marker", color: "orange", size: "10px" },
            });
            
            // إضافة النقطة قبل النقطة الأخيرة (النهاية)
            stops.splice(stops.length - 1, 0, newStop); 
            view.graphics.add(newStop);
            
            isAddingStop = false;
            calculateRoute(); // إعادة حساب المسار
            document.getElementById("info").innerHTML = "📍 تم إضافة نقطة توقف جديدة.";
            updateStopsUI();
        } else {
            // النقر الثالث وما بعده، لإعادة التعيين
            resetMapElements();
            showToast("🔁 تم مسح المسار، حدد نقطة جديدة.");
        }
    });
  });
// ******************************************************


  // دالة مسح العناصر على الخريطة (تم تعديلها)
  document.getElementById("resetBtn").addEventListener("click", () => {
    resetMapElements();
    showToast("✅ تم إعادة تعيين الخريطة.");
    document.getElementById("startMsg").style.display = "block";
  });


  downloadBtn.addEventListener("click", function () {
    if (directionsText.trim() === "") {
      showToast("❌ لا توجد اتجاهات لتحميلها.");
      return;
    }
    const blob = new Blob([directionsText], {
      type: "text/plain;charset=utf-8",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "directions.txt";
    link.click();
    showToast("⬇️ تم تحميل الاتجاهات!");
  });
});