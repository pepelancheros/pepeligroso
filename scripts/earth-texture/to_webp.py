"""Convierte earth.png en earth.webp sin pérdida (los bordes negros quedan limpios)."""
import cv2
cv2.imwrite('earth.webp', cv2.imread('earth.png'), [cv2.IMWRITE_WEBP_QUALITY, 101])
print('earth.webp listo')
