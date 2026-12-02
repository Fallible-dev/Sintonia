"""Arranca Cabina:  python cabina.py   (o Cabina.exe si está empaquetada)"""
if __name__ == "__main__":
    import multiprocessing
    multiprocessing.freeze_support()     # necesario para los procesos de análisis dentro del .exe
    import server
    server.main()
