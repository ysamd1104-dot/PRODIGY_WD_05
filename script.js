const searchInput = document.getElementById('search-input');
const searchForm = document.getElementById('search-form');
const locationBtn = document.getElementById('location-btn');
const searchResults = document.getElementById('search-results');

const weatherContent = document.getElementById('weather-content');
const loading = document.getElementById('loading');
const errorMessage = document.getElementById('error-message');
const errorText = document.getElementById('error-text');

// DOM Elements for Weather Data
const cityNameEl = document.getElementById('city-name');
const currentDateEl = document.getElementById('current-date');
const mainIcon = document.getElementById('main-icon');
const tempValue = document.getElementById('temp-value');
const weatherDesc = document.getElementById('weather-description');

const feelsLikeEl = document.getElementById('feels-like');
const humidityEl = document.getElementById('humidity');
const windSpeedEl = document.getElementById('wind-speed');
const uvIndexEl = document.getElementById('uv-index'); 
const aqiValueEl = document.getElementById('aqi-value');

const forecastContainer = document.getElementById('forecast-container');
const hourlyContainer = document.getElementById('hourly-container');
let tempChart = null;

// Weather Code Mapping
const weatherCodeMap = {
    0: { desc: 'Clear sky', icon: 'ph-sun', nightIcon: 'ph-moon' },
    1: { desc: 'Mainly clear', icon: 'ph-sun', nightIcon: 'ph-moon' },
    2: { desc: 'Partly cloudy', icon: 'ph-cloud-sun', nightIcon: 'ph-cloud-moon' },
    3: { desc: 'Overcast', icon: 'ph-cloud', nightIcon: 'ph-cloud' },
    45: { desc: 'Fog', icon: 'ph-cloud-fog', nightIcon: 'ph-cloud-fog' },
    48: { desc: 'Depositing rime fog', icon: 'ph-cloud-fog', nightIcon: 'ph-cloud-fog' },
    51: { desc: 'Light drizzle', icon: 'ph-cloud-rain', nightIcon: 'ph-cloud-rain' },
    53: { desc: 'Moderate drizzle', icon: 'ph-cloud-rain', nightIcon: 'ph-cloud-rain' },
    55: { desc: 'Dense drizzle', icon: 'ph-cloud-rain', nightIcon: 'ph-cloud-rain' },
    56: { desc: 'Light freezing drizzle', icon: 'ph-cloud-snow', nightIcon: 'ph-cloud-snow' },
    57: { desc: 'Dense freezing drizzle', icon: 'ph-cloud-snow', nightIcon: 'ph-cloud-snow' },
    61: { desc: 'Slight rain', icon: 'ph-cloud-rain', nightIcon: 'ph-cloud-rain' },
    63: { desc: 'Moderate rain', icon: 'ph-cloud-rain', nightIcon: 'ph-cloud-rain' },
    65: { desc: 'Heavy rain', icon: 'ph-cloud-lightning', nightIcon: 'ph-cloud-lightning' },
    66: { desc: 'Light freezing rain', icon: 'ph-cloud-snow', nightIcon: 'ph-cloud-snow' },
    67: { desc: 'Heavy freezing rain', icon: 'ph-cloud-snow', nightIcon: 'ph-cloud-snow' },
    71: { desc: 'Slight snow fall', icon: 'ph-snowflake', nightIcon: 'ph-snowflake' },
    73: { desc: 'Moderate snow fall', icon: 'ph-snowflake', nightIcon: 'ph-snowflake' },
    75: { desc: 'Heavy snow fall', icon: 'ph-snowflake', nightIcon: 'ph-snowflake' },
    77: { desc: 'Snow grains', icon: 'ph-snowflake', nightIcon: 'ph-snowflake' },
    80: { desc: 'Slight rain showers', icon: 'ph-cloud-rain', nightIcon: 'ph-cloud-rain' },
    81: { desc: 'Moderate rain showers', icon: 'ph-cloud-rain', nightIcon: 'ph-cloud-rain' },
    82: { desc: 'Violent rain showers', icon: 'ph-cloud-lightning', nightIcon: 'ph-cloud-lightning' },
    85: { desc: 'Slight snow showers', icon: 'ph-cloud-snow', nightIcon: 'ph-cloud-snow' },
    86: { desc: 'Heavy snow showers', icon: 'ph-cloud-snow', nightIcon: 'ph-cloud-snow' },
    95: { desc: 'Thunderstorm', icon: 'ph-cloud-lightning', nightIcon: 'ph-cloud-lightning' },
    96: { desc: 'Thunderstorm with slight hail', icon: 'ph-cloud-lightning', nightIcon: 'ph-cloud-lightning' },
    99: { desc: 'Thunderstorm with heavy hail', icon: 'ph-cloud-lightning', nightIcon: 'ph-cloud-lightning' },
};

// --- Local Storage for Recent Searches ---
function getRecentSearches() {
    return JSON.parse(localStorage.getItem('recentSearches')) || [];
}

function saveRecentSearch(cityObj) {
    let searches = getRecentSearches();
    searches = searches.filter(s => s.name !== cityObj.name || s.country !== cityObj.country);
    searches.unshift(cityObj);
    if (searches.length > 5) searches.pop();
    localStorage.setItem('recentSearches', JSON.stringify(searches));
}

function showRecentSearches() {
    const searches = getRecentSearches();
    if (searches.length === 0) return;
    
    searchResults.innerHTML = '<div style="padding: 8px 16px; font-size: 12px; color: var(--text-secondary); text-transform: uppercase; font-weight: 600;">Recent Searches</div>';
    searches.forEach(city => {
        const div = document.createElement('div');
        div.className = 'search-result-item';
        div.innerHTML = `<i class="ph ph-clock-counter-clockwise" style="margin-right: 8px; opacity: 0.7;"></i> ${city.name}, ${city.country}`;
        div.addEventListener('click', () => {
            fetchWeatherData(city.latitude, city.longitude, city.name, city.country);
            searchResults.classList.add('hidden');
            searchInput.value = '';
        });
        searchResults.appendChild(div);
    });
    searchResults.classList.remove('hidden');
}

// --- Event Listeners ---
let searchTimeout;
searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    const query = e.target.value.trim();
    
    if (query.length < 3) {
        if (query.length === 0) showRecentSearches();
        else searchResults.classList.add('hidden');
        return;
    }
    
    searchTimeout = setTimeout(() => {
        searchCity(query);
    }, 500);
});

searchInput.addEventListener('focus', () => {
    if (searchInput.value.trim().length === 0) {
        showRecentSearches();
    }
});

searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = searchInput.value.trim();
    if (query.length > 0) searchCity(query, true);
});

locationBtn.addEventListener('click', getUserLocation);

document.addEventListener('click', (e) => {
    if (!searchForm.contains(e.target)) {
        searchResults.classList.add('hidden');
    }
});

// --- Core Functions ---
async function searchCity(query, autoFetch = false) {
    try {
        const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`);
        const data = await res.json();
        
        if (!data.results || data.results.length === 0) {
            if (autoFetch) showError("City not found. Try a different name.");
            else searchResults.classList.add('hidden');
            return;
        }

        if (autoFetch) {
            const city = data.results[0];
            fetchWeatherData(city.latitude, city.longitude, city.name, city.country);
            searchResults.classList.add('hidden');
            searchInput.value = '';
        } else {
            renderSearchResults(data.results);
        }
    } catch (err) {
        console.error(err);
    }
}

function renderSearchResults(results) {
    searchResults.innerHTML = '';
    results.forEach(city => {
        const div = document.createElement('div');
        div.className = 'search-result-item';
        div.textContent = `${city.name}${city.admin1 ? ', ' + city.admin1 : ''}, ${city.country}`;
        div.addEventListener('click', () => {
            fetchWeatherData(city.latitude, city.longitude, city.name, city.country);
            searchResults.classList.add('hidden');
            searchInput.value = '';
        });
        searchResults.appendChild(div);
    });
    searchResults.classList.remove('hidden');
}

function getUserLocation() {
    if (navigator.geolocation) {
        showLoading();
        navigator.geolocation.getCurrentPosition(
            position => {
                const { latitude, longitude } = position.coords;
                fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`)
                    .then(res => res.json())
                    .then(data => {
                        const cityName = data.city || data.locality || "Your Location";
                        fetchWeatherData(latitude, longitude, cityName, data.countryCode || "");
                    })
                    .catch(() => {
                        fetchWeatherData(latitude, longitude, "Your Location", "");
                    });
            },
            err => showError("Location access denied or unavailable.")
        );
    } else {
        showError("Geolocation is not supported.");
    }
}

async function fetchWeatherData(lat, lon, cityName, country) {
    showLoading();
    try {
        // Save to recent
        if (cityName !== "Your Location") {
            saveRecentSearch({ name: cityName, country: country, latitude: lat, longitude: lon });
        }

        // Fetch Weather
        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max&timezone=auto`;
        const weatherRes = await fetch(weatherUrl);
        if (!weatherRes.ok) throw new Error("Failed to fetch weather data");
        const weatherData = await weatherRes.json();

        // Fetch AQI
        const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi&timezone=auto`;
        const aqiRes = await fetch(aqiUrl);
        let aqiData = null;
        if (aqiRes.ok) aqiData = await aqiRes.json();

        updateUI(weatherData, aqiData, cityName, country);
    } catch (err) {
        showError(err.message);
    }
}

function updateUI(data, aqiData, cityName, country) {
    const current = data.current;
    const isDay = current.is_day;
    const code = current.weather_code;
    const weatherInfo = weatherCodeMap[code] || { desc: 'Unknown', icon: 'ph-cloud', nightIcon: 'ph-cloud' };
    
    document.body.className = isDay ? 'day-theme' : '';

    cityNameEl.textContent = country ? `${cityName}, ${country}` : cityName;
    
    // Convert time to local timezone of the city
    const date = new Date(current.time);
    currentDateEl.textContent = date.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'short' });

    tempValue.textContent = Math.round(current.temperature_2m);
    weatherDesc.textContent = weatherInfo.desc;
    mainIcon.className = `ph-fill ${isDay ? weatherInfo.icon : weatherInfo.nightIcon}`;

    feelsLikeEl.textContent = `${Math.round(current.apparent_temperature)}°C`;
    humidityEl.textContent = `${Math.round(current.relative_humidity_2m)}%`;
    windSpeedEl.textContent = `${current.wind_speed_10m} km/h`;
    
    const uvMax = data.daily.uv_index_max ? data.daily.uv_index_max[0] : 0;
    uvIndexEl.textContent = Math.round(uvMax);

    // Update AQI
    if (aqiData && aqiData.current) {
        const aqi = aqiData.current.us_aqi;
        let aqiLabel = "Good";
        if (aqi > 50) aqiLabel = "Moderate";
        if (aqi > 100) aqiLabel = "Unhealthy for Sensitive Groups";
        if (aqi > 150) aqiLabel = "Unhealthy";
        if (aqi > 200) aqiLabel = "Very Unhealthy";
        aqiValueEl.textContent = `${aqi} (${aqiLabel})`;
    } else {
        aqiValueEl.textContent = "N/A";
    }

    renderForecast(data.daily);
    renderHourly(data.hourly);
    renderChart(data.hourly);

    hideLoading();
}

function renderForecast(daily) {
    forecastContainer.innerHTML = '';
    for (let i = 1; i <= 6; i++) {
        if (!daily.time[i]) break;
        const date = new Date(daily.time[i]);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
        const info = weatherCodeMap[daily.weather_code[i]] || { icon: 'ph-cloud' };
        
        forecastContainer.innerHTML += `
            <div class="forecast-item">
                <p>${dayName}</p>
                <i class="ph-fill ${info.icon}"></i>
                <p class="forecast-temp">${Math.round(daily.temperature_2m_max[i])}°</p>
            </div>
        `;
    }
}

function renderHourly(hourly) {
    hourlyContainer.innerHTML = '';
    // Find current hour index based on current time to show next 24 hours
    const now = new Date();
    // Simplified: Just show the first 24 items of the hourly array since timezone=auto already localizes it
    for (let i = 0; i < 24; i++) {
        const timeStr = hourly.time[i]; // e.g., "2023-08-28T14:00"
        const date = new Date(timeStr);
        const hourLabel = date.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
        
        const isDayTime = date.getHours() > 6 && date.getHours() < 19;
        const info = weatherCodeMap[hourly.weather_code[i]] || { icon: 'ph-cloud', nightIcon: 'ph-cloud' };
        const iconClass = isDayTime ? info.icon : info.nightIcon;

        hourlyContainer.innerHTML += `
            <div class="forecast-item">
                <p>${hourLabel}</p>
                <i class="ph-fill ${iconClass}"></i>
                <p class="forecast-temp">${Math.round(hourly.temperature_2m[i])}°</p>
            </div>
        `;
    }
}

function renderChart(hourly) {
    const ctx = document.getElementById('tempChart').getContext('2d');
    if (tempChart) tempChart.destroy(); // Destroy old chart instance if exists

    const labels = [];
    const temps = [];
    for (let i = 0; i < 24; i++) {
        const date = new Date(hourly.time[i]);
        labels.push(date.toLocaleTimeString('en-US', { hour: 'numeric' }));
        temps.push(hourly.temperature_2m[i]);
    }

    const isDay = document.body.classList.contains('day-theme');
    const color = isDay ? '#0ea5e9' : '#3b82f6';
    const gridColor = isDay ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)';
    const textColor = isDay ? '#475569' : '#94a3b8';

    tempChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Temperature (°C)',
                data: temps,
                borderColor: color,
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                borderWidth: 3,
                pointBackgroundColor: color,
                pointRadius: 3,
                pointHoverRadius: 6,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(0,0,0,0.8)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                }
            },
            scales: {
                x: {
                    grid: { display: false, drawBorder: false },
                    ticks: { color: textColor, maxTicksLimit: 8 }
                },
                y: {
                    grid: { color: gridColor, drawBorder: false },
                    ticks: { color: textColor, stepSize: 5 }
                }
            }
        }
    });
}

// Utils
function showLoading() {
    weatherContent.classList.add('hidden');
    errorMessage.classList.add('hidden');
    loading.classList.remove('hidden');
}

function hideLoading() {
    loading.classList.add('hidden');
    weatherContent.classList.remove('hidden');
}

function showError(msg) {
    loading.classList.add('hidden');
    weatherContent.classList.add('hidden');
    errorText.textContent = msg;
    errorMessage.classList.remove('hidden');
}

// Init
fetchWeatherData(51.5085, -0.1257, "London", "GB");
