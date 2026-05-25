class SchmittTrigger {
    constructor(options = {}) {
        this.thresholdHigh = options.thresholdHigh || 0.6;
        this.thresholdLow = options.thresholdLow || 0.4;
        this.hysteresis = options.hysteresis || 0.2;
        this.state = false;
        this.lastState = false;
        this.stateChangeCount = 0;
        this.history = [];
        this.maxHistorySize = options.maxHistorySize || 100;
    }

    process(input) {
        this.lastState = this.state;

        if (this.state === false && input >= this.thresholdHigh) {
            this.state = true;
            this.stateChangeCount++;
            this.logStateChange(input, 'rising');
        } else if (this.state === true && input <= this.thresholdLow) {
            this.state = false;
            this.stateChangeCount++;
            this.logStateChange(input, 'falling');
        }

        return this.state;
    }

    logStateChange(input, direction) {
        this.history.push({
            time: Date.now(),
            input: input,
            state: this.state,
            direction: direction
        });

        if (this.history.length > this.maxHistorySize) {
            this.history.shift();
        }
    }

    getState() {
        return this.state;
    }

    hasStateChanged() {
        return this.state !== this.lastState;
    }

    isRisingEdge() {
        return this.state === true && this.lastState === false;
    }

    isFallingEdge() {
        return this.state === false && this.lastState === true;
    }

    getJitterRate(timeWindow = 1000) {
        const now = Date.now();
        const recentChanges = this.history.filter(h => now - h.time < timeWindow);
        return recentChanges.length;
    }

    setThresholds(high, low) {
        this.thresholdHigh = high;
        this.thresholdLow = low;
        this.hysteresis = high - low;
    }

    setHysteresis(hysteresis) {
        const midpoint = (this.thresholdHigh + this.thresholdLow) / 2;
        this.thresholdHigh = midpoint + hysteresis / 2;
        this.thresholdLow = midpoint - hysteresis / 2;
        this.hysteresis = hysteresis;
    }

    setMidpoint(midpoint) {
        const halfHysteresis = this.hysteresis / 2;
        this.thresholdHigh = midpoint + halfHysteresis;
        this.thresholdLow = midpoint - halfHysteresis;
    }

    reset() {
        this.state = false;
        this.lastState = false;
        this.stateChangeCount = 0;
        this.history = [];
    }

    getStats() {
        return {
            currentState: this.state,
            lastState: this.lastState,
            thresholdHigh: this.thresholdHigh,
            thresholdLow: this.thresholdLow,
            hysteresis: this.hysteresis,
            stateChangeCount: this.stateChangeCount,
            recentJitter1s: this.getJitterRate(1000),
            recentJitter5s: this.getJitterRate(5000)
        };
    }

    static createForTemperature(hysteresisCelsius = 0.5) {
        return new SchmittTrigger({
            thresholdHigh: hysteresisCelsius,
            thresholdLow: -hysteresisCelsius,
            hysteresis: hysteresisCelsius * 2
        });
    }

    static createForHumidity(hysteresisPercent = 5) {
        return new SchmittTrigger({
            thresholdHigh: 50 + hysteresisPercent,
            thresholdLow: 50 - hysteresisPercent,
            hysteresis: hysteresisPercent * 2
        });
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = SchmittTrigger;
}
