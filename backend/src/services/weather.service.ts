import axios, { AxiosInstance } from 'axios';
import type {
  Weather,
  WeatherForecast,
  WeatherAlert,
  WeatherOptions,
  BoundingBox
} from '../types/naturalEvent.types';
import { EventSeverity } from '../types/naturalEvent.types';

const OPENWEATHER_BASE_URL = 'https://api.openweathermap.org/data/2.5';
const CACHE_TTL_MS = 10 * 60_000; // 10 minutes for weather
const ALERT_CACHE_TTL_MS = 15 * 60_000; // 15 minutes for alerts

interface CacheEntry<T> {
  timestamp: number;
  data: T;
}

export class WeatherService {
  private readonly client: AxiosInstance;
  private readonly apiKey: string;
  private readonly weatherCache = new Map<string, CacheEntry<Weather>>();
  private readonly forecastCache = new Map<string, CacheEntry<WeatherForecast[]>>();
  private readonly alertCache = new Map<string, CacheEntry<WeatherAlert[]>>();

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.OPENWEATHER_API_KEY || '';
    
    if (!this.apiKey) {
      console.warn('OpenWeatherMap API key not provided. Weather service will not work.');
      console.warn('Get your free API key at: https://openweathermap.org/api');
    }

    this.client = axios.create({
      baseURL: OPENWEATHER_BASE_URL,
      timeout: 10_000,
    });
  }

  /**
   * Get current weather for a location
   */
  async getCurrentWeather(lat: number, lon: number, options: WeatherOptions = {}): Promise<Weather> {
    if (!this.apiKey) {
      throw new Error('OpenWeatherMap API key is required. Set OPENWEATHER_API_KEY environment variable.');
    }

    const { units = 'metric', lang = 'en' } = options;
    const cacheKey = `${lat},${lon}-${units}`;
    const cached = this.weatherCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    try {
      const response = await this.client.get('/weather', {
        params: {
          lat,
          lon,
          appid: this.apiKey,
          units,
          lang
        }
      });

      const weather = this.parseWeatherResponse(response.data, lat, lon);

      this.weatherCache.set(cacheKey, {
        timestamp: Date.now(),
        data: weather
      });

      return weather;
    } catch (error) {
      console.error('Error fetching current weather:', error);
      
      if (cached) {
        console.warn('Returning stale weather data');
        return cached.data;
      }
      
      throw error;
    }
  }

  /**
   * Get weather forecast for a location (5 day / 3 hour intervals)
   */
  async getForecast(lat: number, lon: number, options: WeatherOptions = {}): Promise<WeatherForecast[]> {
    if (!this.apiKey) {
      throw new Error('OpenWeatherMap API key is required.');
    }

    const { units = 'metric', lang = 'en' } = options;
    const cacheKey = `${lat},${lon}-${units}`;
    const cached = this.forecastCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    try {
      const response = await this.client.get('/forecast', {
        params: {
          lat,
          lon,
          appid: this.apiKey,
          units,
          lang
        }
      });

      const forecast = this.parseForecastResponse(response.data);

      this.forecastCache.set(cacheKey, {
        timestamp: Date.now(),
        data: forecast
      });

      return forecast;
    } catch (error) {
      console.error('Error fetching weather forecast:', error);
      
      if (cached) {
        console.warn('Returning stale forecast data');
        return cached.data;
      }
      
      throw error;
    }
  }

  /**
   * Get weather alerts for a bounding box (simulated - OpenWeather One Call API 3.0 required for real alerts)
   */
  async getWeatherAlerts(bounds: BoundingBox): Promise<WeatherAlert[]> {
    if (!this.apiKey) {
      throw new Error('OpenWeatherMap API key is required.');
    }

    const cacheKey = `${bounds.minLat},${bounds.minLon},${bounds.maxLat},${bounds.maxLon}`;
    const cached = this.alertCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < ALERT_CACHE_TTL_MS) {
      return cached.data;
    }

    try {
      // Note: OpenWeatherMap free tier doesn't include alerts
      // This would require One Call API 3.0 subscription
      // For now, return empty array or fetch from alternative source
      
      // Alternative: Sample center point and check for alerts there
      const centerLat = (bounds.minLat + bounds.maxLat) / 2;
      const centerLon = (bounds.minLon + bounds.maxLon) / 2;

      // This is a placeholder - real implementation would use One Call API
      const alerts: WeatherAlert[] = [];

      this.alertCache.set(cacheKey, {
        timestamp: Date.now(),
        data: alerts
      });

      return alerts;
    } catch (error) {
      console.error('Error fetching weather alerts:', error);
      
      if (cached) {
        console.warn('Returning stale alert data');
        return cached.data;
      }
      
      return []; // Return empty array on error
    }
  }

  /**
   * Parse OpenWeatherMap current weather response
   */
  private parseWeatherResponse(data: any, lat: number, lon: number): Weather {
    return {
      latitude: lat,
      longitude: lon,
      temperature: data.main.temp,
      feelsLike: data.main.feels_like,
      humidity: data.main.humidity,
      pressure: data.main.pressure,
      windSpeed: data.wind.speed,
      windDirection: data.wind.deg || 0,
      cloudiness: data.clouds.all,
      visibility: data.visibility,
      conditions: data.weather[0].main,
      description: data.weather[0].description,
      icon: data.weather[0].icon,
      timestamp: data.dt * 1000
    };
  }

  /**
   * Parse OpenWeatherMap forecast response
   */
  private parseForecastResponse(data: any): WeatherForecast[] {
    return data.list.map((item: any) => ({
      timestamp: item.dt * 1000,
      temperature: item.main.temp,
      conditions: item.weather[0].main,
      description: item.weather[0].description,
      icon: item.weather[0].icon,
      precipitation: item.rain ? (item.rain['3h'] || 0) : 0,
      windSpeed: item.wind.speed,
      humidity: item.main.humidity
    }));
  }

  /**
   * Convert weather condition to severity
   */
  getWeatherSeverity(conditions: string): EventSeverity {
    const condition = conditions.toLowerCase();
    
    if (condition.includes('tornado') || condition.includes('hurricane')) {
      return EventSeverity.EXTREME;
    }
    if (condition.includes('thunderstorm') || condition.includes('squall')) {
      return EventSeverity.SEVERE;
    }
    if (condition.includes('snow') || condition.includes('rain')) {
      return EventSeverity.MODERATE;
    }
    if (condition.includes('drizzle') || condition.includes('mist')) {
      return EventSeverity.LOW;
    }
    
    return EventSeverity.LOW;
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.weatherCache.clear();
    this.forecastCache.clear();
    this.alertCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      apiKeyConfigured: !!this.apiKey,
      weather: {
        size: this.weatherCache.size,
        entries: Array.from(this.weatherCache.entries()).map(([key, entry]) => ({
          key,
          age: Date.now() - entry.timestamp
        }))
      },
      forecast: {
        size: this.forecastCache.size
      },
      alerts: {
        size: this.alertCache.size
      }
    };
  }

  /**
   * Check if API key is configured
   */
  isConfigured(): boolean {
    return !!this.apiKey;
  }
}
