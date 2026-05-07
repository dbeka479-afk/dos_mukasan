# core/admin.py
from django.contrib import admin
from django.utils.html import format_html
from .models import Member, Album, Song, Photo, NewsPost


@admin.register(Member)
class MemberAdmin(admin.ModelAdmin):
    list_display = ['photo_preview', 'name', 'role', 'is_active']
    list_filter = ['is_active']
    search_fields = ['name', 'role']
    prepopulated_fields = {'slug': ('name',)}

    def photo_preview(self, obj):
        if obj.photo:
            return format_html(
                '<img src="{}" style="width:50px;height:50px;'
                'object-fit:cover;border-radius:50%">',
                obj.photo.url
            )
        return "—"
    photo_preview.short_description = "Фото"


class SongInline(admin.TabularInline):
    """Редактирование треков прямо внутри альбома"""
    model = Song
    extra = 1
    fields = ['track_number', 'title', 'audio_file', 'duration_seconds']


@admin.register(Album)
class AlbumAdmin(admin.ModelAdmin):
    list_display = ['cover_preview', 'title', 'year', 'is_published']
    list_filter = ['is_published', 'year']
    prepopulated_fields = {'slug': ('title',)}
    filter_horizontal = ['members']
    inlines = [SongInline]

    def cover_preview(self, obj):
        if obj.cover:
            return format_html(
                '<img src="{}" style="width:60px;height:60px;'
                'object-fit:cover;border-radius:4px">',
                obj.cover.url
            )
        return "—"
    cover_preview.short_description = "Обложка"


@admin.register(Photo)
class PhotoAdmin(admin.ModelAdmin):
    list_display = ['image_preview', 'caption', 'category', 'year', 'is_featured']
    list_filter = ['category', 'is_featured']
    list_editable = ['is_featured']

    def image_preview(self, obj):
        if obj.image:
            return format_html(
                '<img src="{}" style="width:80px;height:60px;object-fit:cover">',
                obj.image.url
            )
        return "—"
    image_preview.short_description = "Превью"


@admin.register(NewsPost)
class NewsPostAdmin(admin.ModelAdmin):
    list_display = ['title', 'published_at', 'is_published']
    list_filter = ['is_published']
    prepopulated_fields = {'slug': ('title',)}
    date_hierarchy = 'published_at'