class DropletManager {
    constructor(canvas, options = {}) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;
        
        this.droplets = [];
        this.maxDroplets = options.maxDroplets || 500;
        
        this.nucleationSites = this.generateNucleationSites(options.nucleationSiteCount || 200);
        this.hysteresisMargin = options.hysteresisMargin || 0.5;
        this.nucleationThreshold = 0;
        
        this.nucleationRateParam = options.nucleationRateParam || 50;
        this.growthRateParam = options.growthRateParam || 50;
        this.evaporationRateParam = options.evaporationRateParam || 50;
        
        this.frameCount = 0;
        this.stats = {
            totalNucleated: 0,
            totalMerged: 0,
            totalEvaporated: 0,
            totalFallen: 0
        };
    }

    generateNucleationSites(count) {
        const sites = [];
        for (let i = 0; i < count; i++) {
            sites.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                energy: 0.3 + Math.random() * 0.7,
                hasDroplet: false
            });
        }
        return sites;
    }

    nucleate(environment) {
        const envState = environment.getState();
        const tempDiff = envState.dewPoint - envState.surfaceTemperature;
        
        const effectiveThreshold = tempDiff > this.nucleationThreshold + this.hysteresisMargin
            ? 1
            : tempDiff < this.nucleationThreshold - this.hysteresisMargin
                ? 0
                : this.nucleationThreshold;
        
        if (tempDiff > this.nucleationThreshold + this.hysteresisMargin) {
            this.nucleationThreshold = tempDiff - this.hysteresisMargin / 2;
        } else if (tempDiff < this.nucleationThreshold - this.hysteresisMargin) {
            this.nucleationThreshold = tempDiff + this.hysteresisMargin / 2;
        }

        const nucleationProbability = envState.nucleationPotential * 
            (this.nucleationRateParam / 100) * effectiveThreshold;

        let newCount = 0;
        this.nucleationSites.forEach(site => {
            if (site.hasDroplet || this.droplets.length >= this.maxDroplets) return;
            
            if (Math.random() < nucleationProbability * site.energy) {
                const droplet = Droplet.createNucleated(site.x, site.y, site.energy);
                droplet.growthRate = this.growthRateParam;
                droplet.evaporationRate = this.evaporationRateParam;
                this.droplets.push(droplet);
                site.hasDroplet = true;
                newCount++;
            }
        });

        this.stats.totalNucleated += newCount;
        return newCount;
    }

    update(environment, deltaTime = 1) {
        this.frameCount += deltaTime;
        
        this.nucleate(environment);
        
        this.droplets.forEach(droplet => {
            droplet.update(environment, deltaTime);
            
            if (droplet.y > this.height + droplet.size) {
                droplet.state = 'fallen';
                this.stats.totalFallen++;
            }
        });

        this.checkMerging();

        const beforeCount = this.droplets.length;
        this.droplets = this.droplets.filter(d => {
            const keep = d.state === 'active';
            if (!keep && d.state === 'evaporated') {
                this.stats.totalEvaporated++;
            }
            return keep;
        });
        
        this.nucleationSites.forEach(site => {
            site.hasDroplet = this.droplets.some(d => {
                const dist = Math.sqrt((d.x - site.x) ** 2 + (d.y - site.y) ** 2);
                return dist < d.size + 3;
            });
        });
    }

    checkMerging() {
        let mergeCount = 0;
        
        for (let i = 0; i < this.droplets.length; i++) {
            for (let j = i + 1; j < this.droplets.length; j++) {
                const d1 = this.droplets[i];
                const d2 = this.droplets[j];
                
                if (d1.state !== 'active' || d2.state !== 'active') continue;
                
                if (d1.isTouching(d2)) {
                    d1.mergeWith(d2);
                    mergeCount++;
                }
            }
        }
        
        this.droplets = this.droplets.filter(d => d.state === 'active');
        this.stats.totalMerged += mergeCount;
        
        return mergeCount;
    }

    draw() {
        this.droplets.forEach(droplet => {
            droplet.draw(this.ctx);
        });
    }

    getStats() {
        const count = this.droplets.length;
        const totalSize = this.droplets.reduce((sum, d) => sum + d.size, 0);
        const avgSize = count > 0 ? totalSize / count : 0;
        const totalVolume = this.droplets.reduce((sum, d) => sum + d.getVolume(), 0);
        const totalArea = this.droplets.reduce((sum, d) => sum + d.getSurfaceArea(), 0);
        
        return {
            count,
            avgSize,
            totalSize,
            totalVolume,
            totalArea,
            ...this.stats
        };
    }

    getDropletStates() {
        return this.droplets.map(d => d.getState());
    }

    findNearbyDroplets(x, y, radius) {
        return this.droplets.filter(d => {
            const dist = Math.sqrt((d.x - x) ** 2 + (d.y - y) ** 2);
            return dist < radius;
        });
    }

    reset() {
        this.droplets = [];
        this.frameCount = 0;
        this.stats = {
            totalNucleated: 0,
            totalMerged: 0,
            totalEvaporated: 0,
            totalFallen: 0
        };
        this.nucleationSites.forEach(s => s.hasDroplet = false);
    }

    setSimulationParameters(params) {
        if (params.nucleationRate !== undefined) this.nucleationRateParam = params.nucleationRate;
        if (params.growthRate !== undefined) this.growthRateParam = params.growthRate;
        if (params.evaporationRate !== undefined) this.evaporationRateParam = params.evaporationRate;
    }

    exportState() {
        return {
            frameCount: this.frameCount,
            stats: { ...this.stats },
            droplets: this.getDropletStates(),
            nucleationSites: this.nucleationSites.map(s => ({
                x: s.x,
                y: s.y,
                energy: s.energy,
                hasDroplet: s.hasDroplet
            }))
        };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = DropletManager;
}
