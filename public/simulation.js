class Droplet {
    constructor(x, y, initialSize = 2) {
        this.x = x;
        this.y = y;
        this.size = initialSize;
        this.age = 0;
        this.contactAngle = 80;
        this.velocityX = (Math.random() - 0.5) * 0.2;
        this.velocityY = 0;
        this.lastMergeTime = 0;
    }

    update(surfaceTemp, dewPoint, growthRate, evaporationRate, frameCount) {
        this.age++;
        
        const growth = Thermodynamics.calculateGrowthRate(this.size, surfaceTemp, dewPoint, growthRate);
        const evaporation = Thermodynamics.calculateEvaporationRate(this.size, surfaceTemp, dewPoint, evaporationRate, frameCount - this.lastMergeTime);
        
        this.size += growth - evaporation;
        
        if (this.size > 5) {
            this.velocityY += 0.01;
            this.y += this.velocityY;
            this.x += this.velocityX;
        }
    }

    draw(ctx) {
        if (this.size <= 0) return;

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

    isAlive() {
        return this.size > 0.5;
    }
}

class LeafSurface {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;
        this.droplets = [];
        this.nucleationSites = this.generateNucleationSites();
        this.veins = this.generateVeins();
        this.nucleationThreshold = 0;
        this.hysteresisMargin = 0.5;
        this.frameCount = 0;
    }

    generateNucleationSites() {
        const sites = [];
        const numSites = 200;
        
        for (let i = 0; i < numSites; i++) {
            sites.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                energy: 0.3 + Math.random() * 0.7,
                hasDroplet: false
            });
        }
        return sites;
    }

    generateVeins() {
        const veins = [];
        
        veins.push({
            startX: this.width * 0.1,
            startY: this.height * 0.5,
            endX: this.width * 0.9,
            endY: this.height * 0.5,
            width: 8
        });

        for (let i = 0; i < 6; i++) {
            const baseX = this.width * (0.2 + i * 0.12);
            veins.push({
                startX: baseX,
                startY: this.height * 0.5,
                endX: baseX - 50 + Math.random() * 100,
                endY: this.height * (0.1 + Math.random() * 0.1),
                width: 4
            });
            veins.push({
                startX: baseX,
                startY: this.height * 0.5,
                endX: baseX - 50 + Math.random() * 100,
                endY: this.height * (0.8 + Math.random() * 0.1),
                width: 4
            });
        }
        
        return veins;
    }

    draw() {
        this.drawBackground();
        this.drawVeins();
        this.drawNucleationSites();
        this.drawDroplets();
    }

    drawBackground() {
        const gradient = this.ctx.createLinearGradient(0, 0, 0, this.height);
        gradient.addColorStop(0, '#4a9c5d');
        gradient.addColorStop(0.5, '#2d7a3e');
        gradient.addColorStop(1, '#1a5c2a');
        
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.width, this.height);

        for (let i = 0; i < 500; i++) {
            const x = Math.random() * this.width;
            const y = Math.random() * this.height;
            const size = 1 + Math.random() * 3;
            
            this.ctx.beginPath();
            this.ctx.arc(x, y, size, 0, Math.PI * 2);
            this.ctx.fillStyle = `rgba(${50 + Math.random() * 30}, ${120 + Math.random() * 40}, ${60 + Math.random() * 30}, ${0.3 + Math.random() * 0.3})`;
            this.ctx.fill();
        }
    }

    drawVeins() {
        this.veins.forEach(vein => {
            const gradient = this.ctx.createLinearGradient(
                vein.startX, vein.startY, vein.endX, vein.endY
            );
            gradient.addColorStop(0, '#1a4a25');
            gradient.addColorStop(0.5, '#0d3015');
            gradient.addColorStop(1, '#1a4a25');

            this.ctx.beginPath();
            this.ctx.moveTo(vein.startX, vein.startY);
            this.ctx.lineTo(vein.endX, vein.endY);
            this.ctx.strokeStyle = gradient;
            this.ctx.lineWidth = vein.width;
            this.ctx.lineCap = 'round';
            this.ctx.stroke();
        });
    }

    drawNucleationSites() {
        this.nucleationSites.forEach(site => {
            const size = 1 + site.energy * 2;
            
            this.ctx.beginPath();
            this.ctx.arc(site.x, site.y, size, 0, Math.PI * 2);
            this.ctx.fillStyle = `rgba(100, 150, 100, ${site.energy * 0.5})`;
            this.ctx.fill();
        });
    }

    drawDroplets() {
        this.droplets.forEach(droplet => {
            droplet.draw(this.ctx);
        });
    }

    nucleate(probability, tempDiff) {
        this.frameCount++;
        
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

        const effectiveProbability = probability * effectiveThreshold;

        this.nucleationSites.forEach(site => {
            if (Math.random() < effectiveProbability * site.energy) {
                const hasDropletNearby = this.droplets.some(d => {
                    const dx = d.x - site.x;
                    const dy = d.y - site.y;
                    return Math.sqrt(dx * dx + dy * dy) < 15;
                });

                if (!hasDropletNearby && this.droplets.length < 500) {
                    const newDroplet = new Droplet(site.x, site.y, 2 + Math.random() * 3);
                    newDroplet.lastMergeTime = this.frameCount;
                    this.droplets.push(newDroplet);
                    site.hasDroplet = true;
                }
            }
        });
    }

    updateDroplets(surfaceTemp, dewPoint, growthRate, evaporationRate) {
        this.checkMerging();
        
        this.droplets = this.droplets.filter(droplet => {
            droplet.update(surfaceTemp, dewPoint, growthRate, evaporationRate, this.frameCount);
            
            if (droplet.y > this.height + droplet.size) {
                return false;
            }
            
            return droplet.isAlive();
        });
    }

    checkMerging() {
        for (let i = 0; i < this.droplets.length; i++) {
            for (let j = i + 1; j < this.droplets.length; j++) {
                const d1 = this.droplets[i];
                const d2 = this.droplets[j];
                
                const dx = d2.x - d1.x;
                const dy = d2.y - d1.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < d1.size + d2.size) {
                    const totalArea = d1.size * d1.size + d2.size * d2.size;
                    const newSize = Math.sqrt(totalArea);
                    
                    d1.size = newSize;
                    d1.x = (d1.x * d1.size * d1.size + d2.x * d2.size * d2.size) / totalArea;
                    d1.y = (d1.y * d1.size * d1.size + d2.y * d2.size * d2.size) / totalArea;
                    d1.lastMergeTime = this.frameCount;
                    d1.velocityX = (d1.velocityX * d1.size + d2.velocityX * d2.size) / (d1.size + d2.size);
                    d1.velocityY = (d1.velocityY * d1.size + d2.velocityY * d2.size) / (d1.size + d2.size);
                    
                    this.droplets.splice(j, 1);
                    j--;
                }
            }
        }
    }

    getStats() {
        const count = this.droplets.length;
        const totalSize = this.droplets.reduce((sum, d) => sum + d.size, 0);
        const avgSize = count > 0 ? (totalSize / count).toFixed(1) : '0';
        
        return { count, avgSize };
    }

    reset() {
        this.droplets = [];
    }
}

class Simulation {
    constructor(canvas) {
        this.leaf = new LeafSurface(canvas);
        this.isRunning = false;
        this.animationId = null;
        
        this.params = {
            temperature: 25,
            humidity: 60,
            surfaceTemp: 20,
            nucleationRate: 50,
            growthRate: 50,
            evaporationRate: 50
        };
    }

    setParam(name, value) {
        this.params[name] = value;
    }

    start() {
        if (!this.isRunning) {
            this.isRunning = true;
            this.animate();
        }
    }

    pause() {
        this.isRunning = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }

    reset() {
        this.pause();
        this.leaf.reset();
        this.leaf.draw();
    }

    animate() {
        if (!this.isRunning) return;

        const dewPoint = Thermodynamics.calculateDewPoint(
            this.params.temperature,
            this.params.humidity
        );

        const tempDiff = dewPoint - this.params.surfaceTemp;

        const nucleationProbability = Thermodynamics.calculateNucleationProbability(
            this.params.surfaceTemp,
            dewPoint,
            this.params.nucleationRate
        );

        this.leaf.nucleate(nucleationProbability, tempDiff);
        this.leaf.updateDroplets(
            this.params.surfaceTemp,
            dewPoint,
            this.params.growthRate,
            this.params.evaporationRate
        );

        this.leaf.draw();

        this.animationId = requestAnimationFrame(() => this.animate());
    }

    getStats() {
        return this.leaf.getStats();
    }

    getThermodynamicInfo() {
        return Thermodynamics.getThermodynamicInfo(
            this.params.temperature,
            this.params.humidity,
            this.params.surfaceTemp
        );
    }
}