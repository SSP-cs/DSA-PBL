CC = gcc
CFLAGS = -std=c99 -Wall -Wextra -O2
SRCS = main.c min_heap.c quadtree.c graph.c city.c matching.c
TARGET = food_rescue

all:
	$(CC) $(CFLAGS) $(SRCS) -lm -o $(TARGET)

clean:
	rm -f $(TARGET) $(TARGET).exe
