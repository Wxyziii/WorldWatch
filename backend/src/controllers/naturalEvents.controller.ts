import { Router, Request, Response } from 'express';
import { NaturalEventService } from '../services/naturalEvent.service';
import { WeatherService } from '../services/weather.service';
import type { NaturalEventFilters, BoundingBox } from '../types/naturalEvent.types';

export function createNaturalEventsRouter(
  naturalEventService: NaturalEventService,
  weatherService: WeatherService
): Router {
  const router = Router();

  /**
   * GET /api/events/earthquakes
   * Get recent earthquakes
   */
  router.get('/api/events/earthquakes', async (req: Request, res: Response) => {
    try {
      const filters = parseFilters(req.query);
      const earthquakes = await naturalEventService.getEarthquakes(filters);
      
      res.json({
        success: true,
        count: earthquakes.length,
        data: earthquakes
      });
    } catch (error) {
      console.error('Error fetching earthquakes:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch earthquakes'
      });
    }
  });

  /**
   * GET /api/events/wildfires
   * Get active wildfires
   */
  router.get('/api/events/wildfires', async (req: Request, res: Response) => {
    try {
      const filters = parseFilters(req.query);
      const wildfires = await naturalEventService.getWildfires(filters);
      
      res.json({
        success: true,
        count: wildfires.length,
        data: wildfires
      });
    } catch (error) {
      console.error('Error fetching wildfires:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch wildfires'
      });
    }
  });

  /**
   * GET /api/events/storms
   * Get active storms
   */
  router.get('/api/events/storms', async (req: Request, res: Response) => {
    try {
      const filters = parseFilters(req.query);
      const storms = await naturalEventService.getStorms(filters);
      
      res.json({
        success: true,
        count: storms.length,
        data: storms
      });
    } catch (error) {
      console.error('Error fetching storms:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch storms'
      });
    }
  });

  /**
   * GET /api/events/all
   * Get all natural events (earthquakes, wildfires, storms)
   */
  router.get('/api/events/all', async (req: Request, res: Response) => {
    try {
      const filters = parseFilters(req.query);
      const events = await naturalEventService.getAllEvents(filters);
      
      res.json({
        success: true,
        count: events.length,
        data: events
      });
    } catch (error) {
      console.error('Error fetching all events:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch events'
      });
    }
  });

  /**
   * GET /api/events/bounds
   * Get events within bounding box
   */
  router.get('/api/events/bounds', async (req: Request, res: Response) => {
    try {
      const { lamin, lomin, lamax, lomax } = req.query;

      if (!lamin || !lomin || !lamax || !lomax) {
        return res.status(400).json({
          success: false,
          error: 'Missing required bounding box parameters: lamin, lomin, lamax, lomax'
        });
      }

      const bounds: BoundingBox = {
        minLat: parseFloat(lamin as string),
        minLon: parseFloat(lomin as string),
        maxLat: parseFloat(lamax as string),
        maxLon: parseFloat(lomax as string)
      };

      const filters = parseFilters(req.query);
      const events = await naturalEventService.getEventsByBounds(bounds, filters);

      res.json({
        success: true,
        count: events.length,
        data: events
      });
    } catch (error) {
      console.error('Error fetching events by bounds:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch events'
      });
    }
  });

  /**
   * GET /api/events/near?lat=XX&lon=YY&radius=ZZ
   * Get events near a location
   */
  router.get('/api/events/near', async (req: Request, res: Response) => {
    try {
      const { lat, lon, radius } = req.query;

      if (!lat || !lon) {
        return res.status(400).json({
          success: false,
          error: 'Missing required parameters: lat, lon'
        });
      }

      const latitude = parseFloat(lat as string);
      const longitude = parseFloat(lon as string);
      const radiusKm = radius ? parseFloat(radius as string) : 500;

      const filters = parseFilters(req.query);
      const events = await naturalEventService.getEventsNearLocation(
        latitude,
        longitude,
        radiusKm,
        filters
      );

      res.json({
        success: true,
        count: events.length,
        radius: radiusKm,
        data: events
      });
    } catch (error) {
      console.error('Error fetching events near location:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch events'
      });
    }
  });

  /**
   * GET /api/events/stats
   * Get event statistics
   */
  router.get('/api/events/stats', async (req: Request, res: Response) => {
    try {
      const filters = parseFilters(req.query);
      const stats = await naturalEventService.getEventStats(filters);
      
      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      console.error('Error fetching event stats:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch statistics'
      });
    }
  });

  /**
   * POST /api/events/filter
   * Filter events with complex criteria
   */
  router.post('/api/events/filter', async (req: Request, res: Response) => {
    try {
      const filters: NaturalEventFilters = req.body;
      const events = await naturalEventService.getAllEvents(filters);
      
      res.json({
        success: true,
        count: events.length,
        data: events
      });
    } catch (error) {
      console.error('Error filtering events:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to filter events'
      });
    }
  });

  /**
   * GET /api/weather/:lat/:lon
   * Get current weather for a location
   */
  router.get('/api/weather/:lat/:lon', async (req: Request, res: Response) => {
    try {
      const lat = parseFloat(req.params.lat);
      const lon = parseFloat(req.params.lon);

      if (isNaN(lat) || isNaN(lon)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid latitude or longitude'
        });
      }

      const weather = await weatherService.getCurrentWeather(lat, lon);
      
      res.json({
        success: true,
        data: weather
      });
    } catch (error) {
      console.error('Error fetching weather:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch weather'
      });
    }
  });

  /**
   * GET /api/weather/:lat/:lon/forecast
   * Get weather forecast for a location
   */
  router.get('/api/weather/:lat/:lon/forecast', async (req: Request, res: Response) => {
    try {
      const lat = parseFloat(req.params.lat);
      const lon = parseFloat(req.params.lon);

      if (isNaN(lat) || isNaN(lon)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid latitude or longitude'
        });
      }

      const forecast = await weatherService.getForecast(lat, lon);
      
      res.json({
        success: true,
        count: forecast.length,
        data: forecast
      });
    } catch (error) {
      console.error('Error fetching forecast:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch forecast'
      });
    }
  });

  /**
   * GET /api/weather/alerts
   * Get weather alerts (requires bounds)
   */
  router.get('/api/weather/alerts', async (req: Request, res: Response) => {
    try {
      const { lamin, lomin, lamax, lomax } = req.query;

      if (!lamin || !lomin || !lamax || !lomax) {
        return res.status(400).json({
          success: false,
          error: 'Missing required bounding box parameters: lamin, lomin, lamax, lomax'
        });
      }

      const bounds: BoundingBox = {
        minLat: parseFloat(lamin as string),
        minLon: parseFloat(lomin as string),
        maxLat: parseFloat(lamax as string),
        maxLon: parseFloat(lomax as string)
      };

      const alerts = await weatherService.getWeatherAlerts(bounds);
      
      res.json({
        success: true,
        count: alerts.length,
        data: alerts
      });
    } catch (error) {
      console.error('Error fetching weather alerts:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch alerts'
      });
    }
  });

  /**
   * DELETE /api/events/cache
   * Clear all event caches (for debugging/refresh)
   */
  router.delete('/api/events/cache', async (req: Request, res: Response) => {
    try {
      naturalEventService.clearAllCaches();
      
      res.json({
        success: true,
        message: 'All caches cleared'
      });
    } catch (error) {
      console.error('Error clearing caches:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to clear caches'
      });
    }
  });

  /**
   * GET /api/events/cache/stats
   * Get cache statistics
   */
  router.get('/api/events/cache/stats', async (req: Request, res: Response) => {
    try {
      const stats = naturalEventService.getAllCacheStats();
      
      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      console.error('Error fetching cache stats:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch cache stats'
      });
    }
  });

  return router;
}

/**
 * Parse query parameters to NaturalEventFilters
 */
function parseFilters(query: any): NaturalEventFilters {
  const filters: NaturalEventFilters = {};

  if (query.eventTypes) {
    filters.eventTypes = Array.isArray(query.eventTypes)
      ? query.eventTypes
      : [query.eventTypes];
  }

  if (query.severities) {
    filters.severities = Array.isArray(query.severities)
      ? query.severities
      : [query.severities];
  }

  if (query.timeRange) {
    filters.timeRange = query.timeRange as '1h' | '24h' | '7d' | '30d';
  }

  if (query.minMagnitude) {
    filters.minMagnitude = parseFloat(query.minMagnitude);
  }

  if (query.maxMagnitude) {
    filters.maxMagnitude = parseFloat(query.maxMagnitude);
  }

  if (query.minConfidence) {
    filters.minConfidence = parseFloat(query.minConfidence);
  }

  if (query.lamin && query.lomin && query.lamax && query.lomax) {
    filters.bounds = {
      minLat: parseFloat(query.lamin),
      minLon: parseFloat(query.lomin),
      maxLat: parseFloat(query.lamax),
      maxLon: parseFloat(query.lomax)
    };
  }

  return filters;
}
