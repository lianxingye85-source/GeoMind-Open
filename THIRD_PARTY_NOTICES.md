# 第三方软件、地图和图像

自主代码采用 [MIT 许可证](LICENSE)。下列上游许可只覆盖对应组件。v1.0 使用团队提供的历史课堂素材，包含地图、历史插图、教学研读手册与课堂节选，共 20 个教学 PDF 路径。有关《国情分界线：胡焕庸线及胡焕庸其人》（胡焕庸等著，胡复孙编，东方出版社，2025 年）的单篇节选保留原署名和出版信息。未附整书或整书检索文本。原件出处及技术核验见 [304 项登记](docs/audit/material-register.csv)、[原件路径](docs/audit/media-verification-121.csv)及[教学材料复核](docs/audit/materials.md)。

**公开访问前逐项确认授权。** 扫描件、第三方照片、地图及其数据信息各有权利来源。请区分课堂使用、公开演示与打包再分发的范围，未确认的部分只在受限环境中核验。教师端登录不会限制对静态素材地址的直接访问。首页书房图由团队请求使用 OpenAI 图像生成工具制作，作为装饰背景。[人口专题编绘说明与论文入口](docs/evidence/README.md)。教学图表依据文献数据或地名关系独立编排，未将现代论文整页作为导读配图。

| 组件或材料 | 范围及修改 | 作者、许可与来源 |
| --- | --- | --- |
| PDF.js 5.6.205 | 本地 PDF 阅读器、Worker、字形映射、标准字体、ICC 与图像解码依赖，按原分发目录保留所用组件和许可 | Mozilla 与贡献者，[Apache-2.0](frontend/assets/reading-room/pdfjs/LICENSE)。子目录 cmaps、standard_fonts、wasm 另附各组件许可 |
| 旧版史料与摘录 | 15 篇图文选编、12 幅教学图、课堂节选及图件。引用以原页为准 | [按课文件表](docs/audit/reading-room.csv)、[历史输入](docs/audit/archive-122.csv)和 [旧版来源说明](docs/audit/recovered/) |
| Three.js | CASE005 的 r128 与片头的 r160 系列模块，本地压缩分发；保留对应版本的许可文件 | Three.js authors，MIT。[R128 许可](frontend/assets/lesson5-r63/THREE-LICENSE.txt) · [片头模块许可](frontend/assets/upgrade32/vendor/THREE-LICENSE.txt) · [上游](https://github.com/mrdoob/three.js) |
| GeoTIFF.js 2.1.3，Esri 解码组件 | CASE005 沙盘的本地 GeoTIFF 解码器，含用于解码图像的编译数据；许可全文在 sandbox63.html 中 | EOX IT Services GmbH，MIT；Esri 解码部分 Apache License 2.0。[本地声明](frontend/assets/lesson5-r63/sandbox63.html) · [GeoTIFF.js](https://github.com/geotiffjs/geotiff.js) · [Esri LERC](https://github.com/Esri/lerc) |
| 地表纹理 | CASE005 的 10 组地表颜色与法线 JPG，共 20 张；另有十张材质缩略图。部分 JPEG 去除附加元数据，像素保持不变 | 原沙盘指向 Poly Haven；CC0。原纹理名及 CC0 许可链接见沙盘素材说明。[Poly Haven 许可](https://polyhaven.com/license) · [沙盘内的素材说明](frontend/assets/lesson5-r63/sandbox63.html) |
| Natural Earth 陆地 | CASE008 局部、全球图保留原有教学标签与路线。独立恢复的人口与农业原图的出处见素材登记表 | Natural Earth，公共领域。Natural Earth 不代表对课程或绘制的路径作任何背书。[上游许可](https://www.naturalearthdata.com/about/terms-of-use/) · [课堂地图的来源和投影说明](frontend/assets/lesson8-r70/maps/MAP_SOURCES.txt) |
| 海底地形背景 | GEBCO Compilation Group (2023), GEBCO_2023 Grid，DOI 10.5285/f98b053b-0cbc-6c23-e053-6c86abc0af7b。UNH–CCOM 服务渲染的 BlueGreen DRA 图嵌入 bathymetry.svg，并叠加课堂地名。本地同主题配图使用该渲染；颜色只表示相对深浅 | GEBCO 发布条款要求署名，来源、视域和服务地址随图保存。此类课图不能用作导航。[GEBCO_2023](https://www.gebco.net/data-products/gridded-bathymetry-data/gebco2023-grid) · [使用条件](https://www.gebco.net/data-products/gridded-bathymetry/terms-of-use) |
| Blue Marble 全球地表纹理 | 片头的地球贴图；仅用于显示 | NASA Goddard Space Flight Center，Reto Stöckli、Robert Simmon 等。保留来源标识。[NASA Earth Observatory](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) · [NASA 媒体使用指南](https://www.nasa.gov/nasa-brand-center/images-and-media/) |
| 巴拿马运河光学图 | panama-2023-nasa.jpg，Landsat 8 于 2023-08-18 拍摄 | NASA Earth Observatory / Wanmei Liang，USGS Landsat 数据。公开影像，保留作者、来源及日期。[NASA 来源](https://science.nasa.gov/earth/earth-observatory/panama-canal-traffic-backup-151778/) |
| 巴拿马运河雷达合成图 | panama-esa-radar.jpg，2020—2022 年 Sentinel 数据。原课堂包的本地副本，公开版图像如有重新编码详见登记。本图及其改编继续适用原许可 | Contains modified Copernicus Sentinel data (2020–22), processed by ESA，CC BY-SA 3.0 IGO。[ESA 来源](https://www.esa.int/ESA_Multimedia/Images/2023/10/Earth_from_Space_Panama_Canal) · [许可](https://creativecommons.org/licenses/by-sa/3.0/igo/) |
| 字体 | 页面使用系统字体栈。原沙盘历史声明内保留 Noto Sans SC 权利说明 | Noto 系列按 SIL Open Font License 1.1 分发。绘图不内嵌字体文件。[Noto CJK](https://github.com/notofonts/noto-cjk) |
| Python 包 | 安装时读取版本锁定清单；本压缩包未内置解释器、wheel 或虚拟环境 | [完整版本、许可、上游来源及已知漏洞查询记录](docs/audit/runtime-dependencies.md) |

国家图书馆和学校图书馆可用于查阅《两淮水利概论》《中国人口之分布》等原件；CASE002 的四份研究题录、教学图说明和导读页码收在 [论文书目](frontend/assets/lesson2-fix43/sources.json)。苏北灌溉总渠工程的档案题名和机构链接收在 [治淮来源页](frontend/assets/lesson6-r75/materials/sources.html)，联合国黑海航运图和 EIA 红海绕航示例的官方入口收在 [航运来源表](frontend/assets/lesson8-r70/sources/IMAGE_SOURCES.json)。这些来源链接本身不授予第三方扫描件的再次分发权。

取得适用授权后，维护者请将权利人、授权范围、裁剪或重编码记录、适用许可和对外署名补入自己版本的清单。项目组保管授权文件；公开说明只列适宜公布的信息。
