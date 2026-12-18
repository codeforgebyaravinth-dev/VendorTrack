package com.telestack.vendortrack.ui.theme

import android.app.Activity
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat

object VtColors {
    val Canvas = Color(0xFFF5F7FB)
    val Surface = Color(0xFFFFFFFF)
    val SurfaceAlt = Color(0xFFEEF2F8)
    val Border = Color(0xFFDDE3EE)
    val Slate900 = Color(0xFF0F172A)
    val Slate700 = Color(0xFF334155)
    val Slate500 = Color(0xFF64748B)
    val Slate200 = Color(0xFFE2E8F0)

    // Executive midnight-to-royal-indigo gradient for business hero headers
    val HeroStart = Color(0xFF0F172A)
    val HeroEnd = Color(0xFF1E296B)

    val Indigo900 = Color(0xFF1E1B4B)
    val Indigo700 = Color(0xFF3730A3)
    val Indigo600 = Color(0xFF4338CA)
    val Indigo50 = Color(0xFFEEF2FF)

    val Emerald900 = Color(0xFF064E3B)
    val Emerald700 = Color(0xFF0F766E)
    val Emerald600 = Color(0xFF0D9488)
    val Emerald50 = Color(0xFFF0FDFA)

    val Amber700 = Color(0xFFB45309)
    val Amber50 = Color(0xFFFFFBEB)
    val Red700 = Color(0xFFDC2626)
    val Red50 = Color(0xFFFEF2F2)
    val Blue700 = Color(0xFF0369A1)
    val Blue50 = Color(0xFFF0F9FF)
    val Violet700 = Color(0xFF6D28D9)
    val Violet50 = Color(0xFFF5F3FF)
}

private val VtLightScheme = lightColorScheme(
    primary = VtColors.Indigo700,
    onPrimary = Color.White,
    primaryContainer = VtColors.Indigo50,
    onPrimaryContainer = VtColors.Indigo900,
    secondary = VtColors.Emerald700,
    onSecondary = Color.White,
    secondaryContainer = VtColors.Emerald50,
    onSecondaryContainer = VtColors.Emerald900,
    tertiary = VtColors.Amber700,
    onTertiary = Color.White,
    background = VtColors.Canvas,
    onBackground = VtColors.Slate900,
    surface = VtColors.Surface,
    onSurface = VtColors.Slate900,
    surfaceVariant = VtColors.SurfaceAlt,
    onSurfaceVariant = VtColors.Slate700,
    outline = VtColors.Border,
    outlineVariant = VtColors.Slate200,
    error = VtColors.Red700,
    onError = Color.White
)

private val VtShapes = Shapes(
    extraSmall = RoundedCornerShape(10.dp),
    small = RoundedCornerShape(14.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp),
    extraLarge = RoundedCornerShape(26.dp)
)

private val VtTypography = Typography(
    headlineLarge = TextStyle(
        fontWeight = FontWeight.ExtraBold,
        fontSize = 25.sp,
        letterSpacing = (-0.4).sp
    ),
    headlineMedium = TextStyle(
        fontWeight = FontWeight.Bold,
        fontSize = 21.sp,
        letterSpacing = (-0.3).sp
    ),
    titleLarge = TextStyle(
        fontWeight = FontWeight.Bold,
        fontSize = 18.sp,
        letterSpacing = (-0.2).sp
    ),
    titleMedium = TextStyle(
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp
    ),
    labelLarge = TextStyle(
        fontWeight = FontWeight.SemiBold,
        fontSize = 12.sp,
        letterSpacing = 0.2.sp
    ),
    bodySmall = TextStyle(
        fontSize = 12.sp,
        lineHeight = 16.sp
    )
)

@Composable
fun VendorTrackTheme(
    darkSystemBars: Boolean = false,
    content: @Composable () -> Unit
) {
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                @Suppress("DEPRECATION")
                window.statusBarColor = if (darkSystemBars) VtColors.HeroStart.toArgb() else VtColors.Surface.toArgb()
                @Suppress("DEPRECATION")
                window.navigationBarColor = if (darkSystemBars) VtColors.HeroEnd.toArgb() else VtColors.Surface.toArgb()
                val controller = WindowCompat.getInsetsController(window, view)
                controller.isAppearanceLightStatusBars = !darkSystemBars
                controller.isAppearanceLightNavigationBars = !darkSystemBars
            }
        }
    }
    MaterialTheme(
        colorScheme = VtLightScheme,
        shapes = VtShapes,
        typography = VtTypography,
        content = content
    )
}
