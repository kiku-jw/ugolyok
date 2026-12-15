#ifndef UGOLYOK_GAME_ENGINE_H
#define UGOLYOK_GAME_ENGINE_H
#include <stdint.h>

// Implemented directly by the shared C++ translation units in src/.
#ifdef __cplusplus
extern "C" {
#endif
void startMenu(uint32_t seed, int guided, int endless, int level, int count,
               int sauce, int gear, uint32_t menu);
void guestOrder(uint32_t seed, int guided, int level, int count, int lane);
void advanceTime(double seconds);
int touchSpit(int lane);
int slowHeat(void);
int usePower(int power);
int airflow(int delta);
uint32_t readEvent(void);
float * _Nonnull snapshotGame(void);
uint8_t * _Nonnull pixelsAddress(void);
float * _Nonnull buildVolume(int row);
uint16_t * _Nonnull facesPtr(void);
int verticesCount(void);
int indicesCount(void);
void sparksBurst(float x, float y, int count, float strength);
const float * _Nonnull advanceSparks(float seconds, float aspect, float wind);
#ifdef __cplusplus
}
#endif
#endif
