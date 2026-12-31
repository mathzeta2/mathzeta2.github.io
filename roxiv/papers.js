// Add future papers here, with a stable archive identifier and paths relative to the site.
window.preprints = [{
  id: "2612.0001", version: 1, posted:"2026-12-31",
  title:"The sharp vorticity threshold for inviscid damping near planar Couette flow",
  zhTitle:"平面 Couette 流附近无黏阻尼的尖锐涡量阈值",
  author:"Rowan Elwick",
  file:"papers/Couette_Sharp_Threshold_Elwick",
  cover:"assets/cover.png",
  pages:25,
  citeKey:"Elwick2026Couette",
  msc:["35Q31","76B47"],
  topics:[["Partial differential equations","偏微分方程"],["Fluid dynamics","流体力学"]],
  keywords:[["Two-dimensional Euler equations","二维 Euler 方程"],["Inviscid damping","无黏阻尼"],["Couette flow","Couette 流"],["Vortex patches","涡斑"]],
  summary:["We determine the sharp amplitude threshold for inviscid damping of nonnegative vorticity perturbations of planar Couette flow and prove optimal logarithmic bounds near the threshold.","我们确定了平面 Couette 流在非负涡量扰动下发生无黏阻尼的尖锐振幅阈值，并证明了临界附近对数损失的最优性。"],
  abstract:[
    "We determine the sharp amplitude threshold for inviscid damping of nonnegative vorticity perturbations of the planar Couette flow <span class='math'>(y, 0)</span>. For an integrable, bounded perturbation with finite second moment and amplitude <span class='math'>L &lt; L<sub>∗</sub> = 3 + 2√2</span>, the induced velocity tends to zero in every <span class='math'>L<sup>p</sup>(ℝ²)</span>, <span class='math'>2 &lt; p ≤ ∞</span>. Stationary elliptic patches exist at every amplitude <span class='math'>L ≥ L<sub>∗</sub></span>. Writing <span class='math'>γ = 1 − L/L<sub>∗</sub></span>, we bound the velocity at time <span class='math'>t ≥ 2</span> by a constant times <span class='math'>[(1 + log(1/γ))/log t]<sup>1/4 + 1/(2p)</sup></span>.",
    "本文确定了平面 Couette 流 <span class='math'>(y, 0)</span> 在非负涡量扰动下发生无黏阻尼的尖锐振幅阈值。若扰动可积、有界、具有有限二阶矩且振幅 <span class='math'>L &lt; L<sub>∗</sub> = 3 + 2√2</span>，则诱导速度在所有 <span class='math'>L<sup>p</sup>(ℝ²)</span>（<span class='math'>2 &lt; p ≤ ∞</span>）中均趋于零。对每个 <span class='math'>L ≥ L<sub>∗</sub></span>，均存在静止椭圆涡斑。令 <span class='math'>γ = 1 − L/L<sub>∗</sub></span>，则当 <span class='math'>t ≥ 2</span> 时，速度范数的上界为常数乘以 <span class='math'>[(1 + log(1/γ))/log t]<sup>1/4 + 1/(2p)</sup></span>。"
  ],
  abstractEnd:[
    "We also obtain uniform strip evacuation and a two-term expansion of the vertical second moment. A sharp angular inequality gives the threshold. Localization strictly increases its optimal coefficient at each finite scale, and we quantify the resulting error. A family of elliptic patches remains concentrated for a time <span class='math'>τ<sub>∗</sub>γ<sup>−1/4</sup> + O(1)</span>. Its exact velocity norms and angular integral yield matching lower bounds for the logarithmic losses at fixed mass and with a uniform initial second-moment bound.",
    "我们还证明了竖直条带内涡量质量的一致衰减，并得到竖直二阶矩的两项展开。临界阈值源于一个尖锐角度不等式。我们证明，在任意有限尺度上，局部化都会使最优常数严格增大，并定量估计了相应误差。一族椭圆涡斑可保持集中达 <span class='math'>τ<sub>∗</sub>γ<sup>−1/4</sup> + O(1)</span> 的时间。在质量固定且初始二阶矩一致有界的条件下，借助其精确速度范数和角度积分，我们得到了与对数损失相匹配的下界。"
  ],
  contents:[
    [1,"Introduction","引言"],[2,"Main theorems","主要定理"],[3,"The stationary obstruction","静止涡斑构造"],[4,"A sharp angular inequality","尖锐角度不等式"],[5,"Hilbert transform of the slope density","斜率密度的 Hilbert 变换"],[7,"Localization and the amplitude threshold","局部化与振幅阈值"],[8,"A counterexample at every finite scale","任意有限尺度下的反例"],[9,"A monotone two-point functional","单调双点泛函"],[12,"From the interaction estimate to a time integral","从相互作用估计到时间积分"],[14,"The modulated Hamiltonian","修正哈密顿量"],[15,"Uniform damping and sharpness","一致阻尼与最优性"],[16,"A family of exact elliptic patches","精确椭圆涡斑解族"],[17,"Time near the critical ellipse","临界椭圆附近的停留时间"],[18,"Exit time and weighted angular integral","离开时间与加权角度积分"],[20,"Velocity norms and matching lower bounds","速度范数与匹配下界"],[21,"Dispersion after the exit","离开后的扩散"],[24,"Appendix A · Transport","附录 A · 输运方程"],[25,"AI disclosure and references","AI 使用声明及参考文献"]
  ]
}];
