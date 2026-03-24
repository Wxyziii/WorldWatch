1. Base Globe (Foundation)

First you need the Earth itself.

Most common engines:

CesiumJS (best for web)
Three.js
Mapbox GL JS
Google Earth Engine

For your project, Cesium is the correct choice.

Base layers you can include:

Satellite imagery
Terrain elevation
3D buildings
Country borders
Cities
Roads
Rivers
Weather overlay
Night/day lighting
Clouds

This is your base world model.

2. Real-Time Movement Layers (Very Important)

This makes the world feel alive.

Aircraft

Data sources:

OpenSky Network
ADS-B Exchange

Show:

Aircraft positions
Heading
Altitude
Speed
Trails
Military aircraft highlight
Ships

AIS data:

Cargo ships
Tankers
Military ships
Fishing vessels
Ports
Satellites
Starlink
ISS
Weather satellites
Spy satellites (public orbit data)
Orbit paths
Coverage area

These three layers alone already make the globe look like a military command interface.

3. OSINT / Intelligence Layers

This is where it becomes like Palantir-style OSINT (company: Palantir Technologies).

You could include:

Global Events
News events
Protests
Conflicts
Terror attacks
Elections
Cyber attacks
Infrastructure incidents
Power outages

Data sources:

GDELT
NewsAPI
ACLED (conflicts)
Twitter/X scraping
Reddit scraping

Display:

Event markers
Timeline
Heatmaps
Event clustering
4. Infrastructure Layer (Very Cool)

This is something most flight trackers don’t have.

You could map:

Airports
Seaports
Railways
Highways
Bridges
Dams
Power plants
Nuclear plants
Oil refineries
Pipelines
Wind farms
Solar farms
Data centers
Undersea cables
Military bases
Radar stations
Space launch sites

Most of this data comes from:

OpenStreetMap
Natural Earth
Government open data

This turns your globe into a global infrastructure map.

5. Environmental / Natural Events

Add:

Earthquakes
Volcanoes
Wildfires
Hurricanes
Storms
Floods
Temperature
Wind
Ocean currents
Sea ice
Air pollution
Lightning strikes

This makes it useful for:

Disaster monitoring
Climate
Weather tracking
6. City-Level Intelligence (Advanced)

This is what that WorldView demo was doing.

You could include:

Traffic flow
Public transport
CCTV cameras (public traffic cams)
Parking
Construction sites
Population density (night lights)
Cell towers
WiFi networks (mapped)
Drones
Delivery vehicles

This becomes city digital twin territory.

7. Visual Modes / Shaders (Very Cool Idea)

Like in the text you posted:
Different viewing modes:

Normal satellite
Night vision
Thermal / FLIR
Radar mode
Wireframe
Topographic
Political map
Weather radar
Anime / cel shading
CRT military display
Heatmap mode
Dark OSINT mode

This is mostly graphics shaders.

8. Time / Timeline Feature (Super Important)

One very powerful feature:

Time slider

User can:

Go back 1 hour
Go back 1 day
Go back 1 week
Replay aircraft movement
Replay ship movement
Replay conflicts
Replay storms
Replay satellite passes

This turns your app from map → simulation / history viewer.

9. AI Layer (Future / Very Advanced)

Eventually you could add AI like:

User asks:

“Show military aircraft over Europe”
“Show all tankers near China”
“Where are the biggest wildfires right now?”
“Show satellites passing over Norway tonight”
“Find busiest shipping lanes”
“Detect unusual aircraft movement”

This is spatial intelligence, not just a map.

10. If You Want a Feature List (Good Project Scope)

Here is a very good feature list for your project:

Core Features
3D globe
Aircraft tracking
Ship tracking
Satellite tracking
Earthquakes
Weather
Wildfires
News events
Conflict events
Infrastructure
Layer toggles
Timeline slider
Search locations
Click objects for info
Real-time updates
Filters
Heatmaps
Trails
Day/night cycle
Different viewing modes
Globe → city zoom
WebSocket real-time updates

That is already a huge project.