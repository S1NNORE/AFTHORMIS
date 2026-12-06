import {
  Swords, TrainFront, Skull, Clapperboard, GraduationCap, Sprout, Gamepad2, Code2, Dices, Box, PersonStanding,
  LayoutTemplate, Film, BookOpen, Dumbbell, Star, Sword, Zap, Flame, Crown, Timer, Hourglass, Shield, Gem, Infinity,
  CalendarCheck, Mountain, Camera, Images, BookMarked, ScrollText, UserCheck, Users, Flag, Inbox, Moon, Sunrise,
  AlarmClock, Map, Layers, Waves, Coffee, Sparkles, Plus, CheckCircle2, Check, UserPlus, FolderPlus, NotebookPen,
  Image, Play, Trophy, Bot, Music, Palette, Brain, Rocket, Target, Heart, Globe, Pencil, Wand2, Ghost, Cpu, Mic,
  Languages, PenTool, Hammer, Bike, Car, Coins, Gift, Feather, Leaf, Sun, Cloud, Bolt, Crosshair, Castle, Clock, PenLine, Lightbulb, Tv, Popcorn, Briefcase,
  History, Bug, BedDouble, Compass, Circle, Wrench, CalendarRange, ClipboardCheck, GitMerge, CalendarClock,
} from 'lucide-react'
import type { LucideProps } from 'lucide-react'
import type { FC } from 'react'

export const ICONS: Record<string, FC<LucideProps>> = {
  Swords, TrainFront, Skull, Clapperboard, GraduationCap, Sprout, Gamepad2, Code2, Dices, Box, PersonStanding,
  LayoutTemplate, Film, BookOpen, Dumbbell, Star, Sword, Zap, Flame, Crown, Timer, Hourglass, Shield, Gem, Infinity,
  CalendarCheck, Mountain, Camera, Images, BookMarked, ScrollText, UserCheck, Users, Flag, Inbox, Moon, Sunrise,
  AlarmClock, Map, Layers, Waves, Coffee, Sparkles, Plus, CheckCircle2, Check, UserPlus, FolderPlus, NotebookPen,
  Image, Play, Trophy, Bot, Music, Palette, Brain, Rocket, Target, Heart, Globe, Pencil, Wand2, Ghost, Cpu, Mic,
  Languages, PenTool, Hammer, Bike, Car, Coins, Gift, Feather, Leaf, Sun, Cloud, Bolt, Crosshair, Castle, Clock, PenLine, Lightbulb, Tv, Popcorn, Briefcase,
  History, Bug, BedDouble, Compass, Circle, Wrench, CalendarRange, ClipboardCheck, GitMerge, CalendarClock,
}
export const ICON_CHOICES = Object.keys(ICONS)

export function Icon({ name, ...p }: { name?: string } & LucideProps) {
  const C = (name && ICONS[name]) || Star
  return <C {...p} />
}
