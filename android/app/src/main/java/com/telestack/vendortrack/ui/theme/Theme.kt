package com.telestack.vendortrack.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

object VtColors {
    val Canvas = Color(0xFFEEF2F6)
    val Surface = Color(0xFFFFFFFF)
    val SurfaceAlt = Color(0xFFF8FAFC)
    val Border = Color(0xFFCBD5E1)
    val Slate900 = Color(0xFF0F172A)
    val Slate700 = Color(0xFF334155)
    val Slate500 = Color(0xFF64748B)
    val Indigo700 = Color(0xFF4338CA)
    val Indigo50 = Color(0xFFEEF2FF)
    val Emerald700 = Color(0xFF047857)
    val Emerald50 = Color(0xFFECFDF5)
    val Amber700 = Color(0xFFB45309)
    val Amber50 = Color(0xFFFFFBEB)
    val Red700 = Color(0xFFB91C1C)
    val Red50 = Color(0xFFFEF2F2)
    val Blue700 = Color(0xFF1D4ED8)
    val Blue50 = Color(0xFFEFF6FF)
}

private val VtLightScheme = lightColorScheme(
    primary = VtColors.Indigo700,
    onPrimary = Color.White,
    primaryContainer = VtColors.Indigo50,
    onPrimaryContainer = VtColors.Indigo700,
    secondary = VtColors.Slate900,
    onSecondary = Color.White,
    tertiary = VtColors.Emerald700,
    onTertiary = Color.White,
    background = VtColors.Canvas,
    onBackground = VtColors.Slate900,
    surface = VtColors.Surface,
    onSurface = VtColors.Slate900,
    surfaceVariant = VtColors.SurfaceAlt,
    onSurfaceVariant = VtColors.Slate700,
    outline = VtColors.Border,
    error = VtColors.Red700,
    onError = Color.White
)

// Sharp, rigid architectural corners matching the Desktop Dashboard
private val VtShapes = Shapes(
    extraSmall = RoundedCornerShape(0.dp),
    small = RoundedCornerShape(2.dp),
    medium = RoundedCornerShape(2.dp),
    large = RoundedCornerShape(2.dp),
    extraLarge = RoundedCornerShape(2.dp)
)

private val VtTypography = Typography(
    headlineMedium = TextStyle(
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        letterSpacing = (-0.2).sp
    ),
    titleLarge = TextStyle(
        fontWeight = FontWeight.Bold,
        fontSize = 18.sp
    ),
    titleMedium = TextStyle(
        fontWeight = FontWeight.Bold,
        fontSize = 15.sp
    ),
    labelLarge = TextStyle(
        fontWeight = FontWeight.SemiBold,
        fontSize = 13.sp
    )
)

@Composable
fun VendorTrackTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = VtLightScheme,
        shapes = VtShapes,
        typography = VtTypography,
        content = content
    )
}
