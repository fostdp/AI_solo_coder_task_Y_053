class Droplet {
    constructor(x, y, initialSize = 2, options = {}) {
        this.id = Math.random().toString(36).substr(2, 9);
        this.x = x;
        this.y = y;
        this.size = initialSize;
        this.age = 0;
        
        this.contactAngle = options.contactAngle || 80;
        this.surfaceEnergy = options.surfaceEnergy || 0.072;
        
        this.velocityX = options.velocityX || (Math.random() - 0.5) * 0.2;
        this.velocityY = options.velocityY || 0;
        
        this.lastMergeTime = 0;
        this.frameCount = 0;
        
        this.growthRate = options.growthRate || 50;
        this.evaporationRate = options.evaporationRate || 50;
        
        this.state = 'active';
        this.history = [];
        this.maxHistoryLength = options.maxHistoryLength || 10;
    }

    update(environment, deltaTime = 1) {
        if (this.state !== 'active') return;
        
        this.frameCount += deltaTime;
        this.age += deltaTime;
        
        const envState = environment.getState();
        
        const framesSinceMerge = this.frameCount - this.lastMergeTime;
        const growth = Thermodynamics.calculateGrowthRate(
            this.size,
            envState.surfaceTemperature,
            envState.dewPoint,
            this.growthRate
        );
        const evaporation = Thermodynamics.calculateEvaporationRate(
            this.size,
            envState.surfaceTemperature,
            envState.dewPoint,
            this.evaporationRate,
            framesSinceMerge
        );
        
        const netGrowth = growth - evaporation;
        this.size += netGrowth * deltaTime;
        
        if (this.size > 5) {
            this.velocityY += 0.01 * deltaTime;
            this.y += this.velocityY * deltaTime;
            this.x += this.velocityX * deltaTime;
        }
        
        this.history.push({
            time: this.frameCount,
            size: this.size,
            growth: growth,
            evaporation: evaporation,
            velocityY: this.velocityY
        });
        if (this.history.length > this.maxHistoryLength) {
            this.history.shift();
        }
        
        if (this.size <= 0.1) {
            this.state = 'evaporated';
        }
        
        return {
            growth,
            evaporation,
            netGrowth,
            size: this.size
        };
    }

    mergeWith(otherDroplet) {
        const totalArea = this.size * this.size + otherDroplet.size * otherDroplet.size;
        const newSize = Math.sqrt(totalArea);
        
        this.x = (this.x * this.size * this.size + otherDroplet.x * otherDroplet.size * otherDroplet.size) / totalArea;
        this.y = (this.y * this.size * this.size + otherDroplet.y * otherDroplet.size * otherDroplet.size) / totalArea;
        
        this.velocityX = (this.velocityX * this.size + otherDroplet.velocityX * otherDroplet.size) / (this.size + otherDroplet.size);
        this.velocityY = (this.velocityY * this.size + otherDroplet.velocityY * otherDroplet.size) / (this.size + otherDroplet.size);
        
        this.size = newSize;
        this.lastMergeTime = this.frameCount;
        
        otherDroplet.state = 'merged';
        
        return {
            newSize,
            sizeIncrease: newSize - Math.max(this.size, otherDroplet.size)
        };
    }

    distanceTo(otherDroplet) {
        const dx = this.x - otherDroplet.x;
        const dy = this.y - otherDroplet.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    isTouching(otherDroplet) {
        return this.distanceTo(otherDroplet) < (this.size + otherDroplet.size);
    }

    draw(ctx) {
        if (this.state !== 'active' || this.size <= 0) return;

        const gradient = ctx.createRadialGradient(
            this.x - this.size * 0.3, this.y - this.size * 0.3, 0,
            this.x, this.y, this.size
        );
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        gradient.addColorStop(0.4, 'rgba(200, 230, 255, 0.8)');
        gradient.addColorStop(0.7, 'rgba(100, 180, 255, 0.6)');
        gradient.addColorStop(1, 'rgba(50, 130, 220, 0.4)');

        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(this.x - this.size * 0.3, this.y - this.size * 0.3, this.size * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fill();
    }

    getState() {
        return {
            id: this.id,
            x: this.x,
            y: this.y,
            size: this.size,
            age: this.age,
            state: this.state,
            velocityX: this.velocityX,
            velocityY: this.velocityY,
            contactAngle: this.contactAngle
        };
    }

    getSurfaceArea() {
        return Math.PI * this.size * this.size;
    }

    getVolume() {
        return (4 / 3) * Math.PI * Math.pow(this.size, 3);
    }

    getSurfaceTensionEnergy(environment) {
        const envState = environment.getState();
        return this.getSurfaceArea() * envState.surfaceTension;
    }

    getAverageGrowthRate() {
        if (this.history.length < 2) return 0;
        const recent = this.history.slice(-10);
        const totalGrowth = recent.reduce((sum, h) => sum + h.netGrowth, 0);
        return totalGrowth / recent.length;
    }

    static createNucleated(x, y, energy = 0.5) {
        const initialSize = 1 + energy * 3;
        return new Droplet(x, y, initialSize);
    }

    static mergeMultiple(droplets) {
        if (droplets.length < 2) return droplets[0];
        
        let result = droplets[0];
        for (let i = 1; i < droplets.length; i++) {
            result.mergeWith(droplets[i]);
        }
        return result;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = Droplet;
}
