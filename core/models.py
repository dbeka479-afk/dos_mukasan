# core/models.py
from django.db import models
from django.utils.text import slugify


class Member(models.Model):
    """Участник группы"""
    name = models.CharField("Имя", max_length=100)
    slug = models.SlugField(unique=True, blank=True)
    bio = models.TextField("Биография")
    photo = models.ImageField("Фото", upload_to='members/')
    role = models.CharField("Роль", max_length=100,
                            help_text="Например: Вокал, Гитара")
    birth_date = models.DateField("Дата рождения", null=True, blank=True)
    death_date = models.DateField("Дата смерти", null=True, blank=True)
    is_active = models.BooleanField("Активный участник", default=True)
    order = models.PositiveIntegerField("Порядок отображения", default=0)

    class Meta:
        verbose_name = "Участник"
        verbose_name_plural = "Участники"
        ordering = ['order', 'name']

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Album(models.Model):
    """Музыкальный альбом"""
    title = models.CharField("Название", max_length=200)
    slug = models.SlugField(unique=True, blank=True)
    year = models.PositiveIntegerField("Год выпуска")
    cover = models.ImageField("Обложка", upload_to='albums/covers/')
    description = models.TextField("Описание", blank=True)
    members = models.ManyToManyField(
        Member, verbose_name="Участники", blank=True,
        related_name='albums'
    )
    is_published = models.BooleanField("Опубликован", default=True)

    class Meta:
        verbose_name = "Альбом"
        verbose_name_plural = "Альбомы"
        ordering = ['-year']

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.title)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.title} ({self.year})"


class Song(models.Model):
    """Песня в альбоме"""
    album = models.ForeignKey(
        Album, on_delete=models.CASCADE,
        related_name='songs', verbose_name="Альбом"
    )
    title = models.CharField("Название", max_length=200)
    audio_file = models.FileField(
        "Аудиофайл", upload_to='songs/audio/',
        null=True, blank=True
    )
    lyrics = models.TextField("Текст песни", blank=True)
    track_number = models.PositiveIntegerField("Номер трека", default=1)
    duration_seconds = models.PositiveIntegerField(
        "Длительность (сек)", null=True, blank=True
    )

    class Meta:
        verbose_name = "Песня"
        verbose_name_plural = "Песни"
        ordering = ['album', 'track_number']
        unique_together = [['album', 'track_number']]

    @property
    def duration_display(self):
        if self.duration_seconds:
            mins = self.duration_seconds // 60
            secs = self.duration_seconds % 60
            return f"{mins}:{secs:02d}"
        return ""

    def __str__(self):
        return f"{self.track_number}. {self.title}"


class Photo(models.Model):
    """Фото для галереи"""
    CATEGORIES = [
        ('concert', 'Концерты'),
        ('backstage', 'За кулисами'),
        ('portrait', 'Портреты'),
        ('archive', 'Архивные'),
    ]
    image = models.ImageField("Фото", upload_to='gallery/')
    caption = models.CharField("Подпись", max_length=300, blank=True)
    year = models.PositiveIntegerField("Год", null=True, blank=True)
    category = models.CharField(
        "Категория", max_length=20,
        choices=CATEGORIES, default='archive'
    )
    is_featured = models.BooleanField("На главной", default=False)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Фото"
        verbose_name_plural = "Фотогалерея"
        ordering = ['-year', '-uploaded_at']

    def __str__(self):
        return self.caption or f"Фото {self.id}"


class NewsPost(models.Model):
    """Новости"""
    title = models.CharField("Заголовок", max_length=300)
    slug = models.SlugField(unique=True, blank=True)
    content = models.TextField("Содержание")
    cover = models.ImageField(
        "Обложка", upload_to='news/', null=True, blank=True
    )
    published_at = models.DateTimeField(
        "Дата публикации", null=True, blank=True
    )
    is_published = models.BooleanField("Опубликовано", default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Новость"
        verbose_name_plural = "Новости"
        ordering = ['-published_at']

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.title)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title