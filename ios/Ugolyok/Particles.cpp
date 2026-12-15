#include "GameEngine.h"
#include "../../src/sparks.cpp"

const float *advanceSparks(float seconds, float aspect, float wind) {
    static_assert(sizeof(sparks::Spark) == 8 * sizeof(float));
    return &sparksStep(seconds, aspect, wind, 0)->x;
}
