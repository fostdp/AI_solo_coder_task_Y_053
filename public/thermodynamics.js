class Thermodynamics {
    static calculateSaturationVaporPressure(temperature) {
        const T = temperature + 273.15;
        const a = 6.1121;
        const b = 18.678;
        const c = 257.14;
        const d = 234.5;
        return a * Math.exp((b - temperature / d) * temperature / (c + temperature));
    }

    static calculateActualVaporPressure(temperature, relativeHumidity) {
        const saturationPressure = this.calculateSaturationVaporPressure(temperature);
        return saturationPressure * (relativeHumidity / 100);
    }

    static calculateDewPoint(temperature, relativeHumidity) {
        const a = 6.1121;
        const b = 17.67;
        const c = 243.5;
        
        const saturationPressure = this.calculateSaturationVaporPressure(temperature);
        const actualPressure = saturationPressure * (relativeHumidity / 100);
        
        const gamma = Math.log(actualPressure / a);
        return (c * gamma) / (b - gamma);
    }

    static calculateCriticalDewPoint(surfaceTemperature, contactAngle = 90) {
        const surfaceTensionEffect = (Math.cos(contactAngle * Math.PI / 180) + 1) / 2;
        return surfaceTemperature + (surfaceTensionEffect * 3);
    }

    static calculateSurfaceTension(temperature) {
        const gamma0 = 75.6;
        const dGammaDT = -0.152;
        return gamma0 + dGammaDT * (temperature - 20);
    }

    static calculateNucleationProbability(surfaceTemp, dewPoint, nucleationRate) {
        const tempDiff = dewPoint - surfaceTemp;
        
        if (tempDiff <= 0) return 0;
        
        const baseProbability = Math.min(tempDiff / 10, 1);
        return baseProbability * (nucleationRate / 100);
    }

    static calculateGrowthRate(dropletSize, surfaceTemp, dewPoint, growthRateParam) {
        const tempDiff = dewPoint - surfaceTemp;
        
        if (tempDiff <= 0) return 0;
        
        const maxGrowthRate = 0.5;
        const sizeFactor = 1 / (1 + dropletSize / 50);
        return maxGrowthRate * sizeFactor * (tempDiff / 5) * (growthRateParam / 100);
    }

    static calculateEvaporationRate(dropletSize, surfaceTemp, dewPoint, evaporationRateParam, framesSinceMerge = 1000) {
        const tempDiff = surfaceTemp - dewPoint;
        
        if (tempDiff <= 0) return 0;
        
        const maxEvaporationRate = 0.3;
        const surfaceAreaFactor = dropletSize * dropletSize * Math.PI;
        const normalizedSurfaceArea = surfaceAreaFactor / 100;
        
        const mergeRecoveryFrames = 60;
        const mergeSuppressionFactor = Math.min(framesSinceMerge / mergeRecoveryFrames, 1);
        
        return maxEvaporationRate * normalizedSurfaceArea * (tempDiff / 10) * (evaporationRateParam / 100) * mergeSuppressionFactor;
    }

    static calculateContactAngle(surfaceEnergy, dropletSize) {
        const baseAngle = 80;
        const sizeEffect = dropletSize > 20 ? -10 : 0;
        return baseAngle + sizeEffect;
    }

    static getThermodynamicInfo(temperature, humidity, surfaceTemp) {
        const dewPoint = this.calculateDewPoint(temperature, humidity);
        const criticalDewPoint = this.calculateCriticalDewPoint(surfaceTemp);
        const vaporPressure = this.calculateSaturationVaporPressure(temperature);
        const surfaceTension = this.calculateSurfaceTension(surfaceTemp);

        return {
            dewPoint: dewPoint.toFixed(2),
            criticalDewPoint: criticalDewPoint.toFixed(2),
            vaporPressure: vaporPressure.toFixed(2) + ' hPa',
            surfaceTension: surfaceTension.toFixed(2) + ' mN/m'
        };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = Thermodynamics;
}